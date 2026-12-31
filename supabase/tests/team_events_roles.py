"""Role test for the team events data layer.

Runs against a disposable backend only (a draft's own database): it creates
clubs, users and events and deletes accounts. Needs SUPABASE_URL,
SUPABASE_PUBLISHABLE_KEY and SUPABASE_SERVICE_ROLE_KEY in the environment.
"""
import json, os, sys, time, urllib.request, urllib.error, uuid
from datetime import datetime, timedelta, timezone

URL = os.environ["SUPABASE_URL"].rstrip("/")
PUB = os.environ["SUPABASE_PUBLISHABLE_KEY"]
SRK = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
RUN = uuid.uuid4().hex[:8]
PW = "Tt-" + uuid.uuid4().hex
checks = []

def http(method, path, token=None, body=None, key=PUB, prefer=None):
    headers = {"apikey": key, "Content-Type": "application/json"}
    if token: headers["Authorization"] = f"Bearer {token}"
    if prefer: headers["Prefer"] = prefer
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except Exception: return e.code, raw

def svc(method, path, body=None, prefer="return=representation"):
    s, d = http(method, path, SRK, body, key=SRK, prefer=prefer)
    assert s < 300, (method, path, s, d)
    return d

def ok(name, cond, detail=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"))

def refused(name, status, data, code=None):
    msg = json.dumps(data) if not isinstance(data, str) else data
    cond = status >= 400 and (code is None or code in msg)
    ok(name, cond, f"{status} {msg[:300]}")

def user(label, is_parent=False):
    email = f"te-{label}-{RUN}@example.com"
    d = svc("POST", "/auth/v1/admin/users", {"email": email, "password": PW, "email_confirm": True})
    uid = d["id"]
    svc("POST", "/rest/v1/profiles", {"user_id": uid, "display_name": f"TE {label}", "is_parent": is_parent, "is_approved": True})
    s, t = http("POST", "/auth/v1/token?grant_type=password", body={"email": email, "password": PW})
    assert s == 200, (s, t)
    return {"id": uid, "token": t["access_token"], "label": label}

def iso(dt): return dt.astimezone(timezone.utc).isoformat()
now = datetime.now(timezone.utc)

# ------------------------------------------------------------------ setup
clubA = svc("POST", "/rest/v1/clubs", {"name": f"TE Club A {RUN}", "slug": f"te-a-{RUN}", "sport": "football"})[0]["id"]
clubB = svc("POST", "/rest/v1/clubs", {"name": f"TE Club B {RUN}", "slug": f"te-b-{RUN}", "sport": "football"})[0]["id"]
coach, p1, p2, p3 = user("coach"), user("p1"), user("p2"), user("p3")
parent, coachB, pB = user("parent", True), user("coachB"), user("pB")
def member(u, club, role): svc("POST", "/rest/v1/club_memberships", {"user_id": u["id"], "club_id": club, "role_in_club": role, "status": "active"})
member(coach, clubA, "coach"); member(p1, clubA, "athlete"); member(p2, clubA, "athlete"); member(p3, clubA, "athlete")
member(coachB, clubB, "coach"); member(pB, clubB, "athlete")
teamX = svc("POST", "/rest/v1/club_teams", {"club_id": clubA, "name": "X"})[0]["id"]
teamY = svc("POST", "/rest/v1/club_teams", {"club_id": clubA, "name": "Y"})[0]["id"]
teamB = svc("POST", "/rest/v1/club_teams", {"club_id": clubB, "name": "B"})[0]["id"]
for u, t in ((p1, teamX), (p3, teamX), (p2, teamY), (pB, teamB)):
    svc("POST", "/rest/v1/club_team_members", {"team_id": t, "user_id": u["id"]})
svc("POST", "/rest/v1/parent_athletes", {"parent_user_id": parent["id"], "athlete_id": p1["id"]})

def ev(token, **kw):
    return http("POST", "/rest/v1/team_events", token, kw, prefer="return=representation")
def mk(**kw):
    s, d = ev(coach["token"], **kw); assert s == 201, (s, d); return d[0]
def rpc(name, token, args): return http("POST", f"/rest/v1/rpc/{name}", token, args)
def get(path, token): return http("GET", "/rest/v1/" + path, token)
def ids(rows): return {r["id"] for r in rows}

day = (now + timedelta(days=10)).replace(hour=16, minute=0, second=0, microsecond=0)
# ------------------------------------------------------------------ 1 events
e_tr = mk(club_id=clubA, team_id=teamX, kind="training", title="Training", starts_at=iso(day), ends_at=iso(day + timedelta(minutes=90)))
e_ma = mk(club_id=clubA, team_id=teamX, kind="match", title="Match", starts_at=iso(day + timedelta(hours=3)), ends_at=iso(day + timedelta(hours=5)), opponent="B 93", home_away="home")
ok("two events on the same day for one team", e_tr["starts_at"][:10] == e_ma["starts_at"][:10] and e_tr["id"] != e_ma["id"])
ok("created_by is the coach", e_tr["created_by"] == coach["id"])
e_club = mk(club_id=clubA, team_id=None, kind="other", title="Club day", starts_at=iso(day), ends_at=iso(day + timedelta(hours=2)))
e_y = mk(club_id=clubA, team_id=teamY, kind="training", title="Y training", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1)))
refused("opponent only allowed for a match", *ev(coach["token"], club_id=clubA, team_id=teamX, kind="training", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1)), opponent="X"), code="team_events_match_fields")
refused("goals only allowed for a match", *ev(coach["token"], club_id=clubA, kind="other", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1)), goals_for=1), code="team_events_match_fields")
refused("goals above 99 refused", *ev(coach["token"], club_id=clubA, kind="match", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1)), goals_for=100))
refused("end before start refused", *ev(coach["token"], club_id=clubA, kind="training", title="t", starts_at=iso(day), ends_at=iso(day - timedelta(minutes=1))), code="team_events_time_range")
refused("longer than 24 hours refused", *ev(coach["token"], club_id=clubA, kind="training", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=24, minutes=1))), code="team_events_time_range")
refused("team from another club refused", *ev(coach["token"], club_id=clubA, team_id=teamB, kind="training", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1))), code="team_event_team_not_in_club")
refused("coach of another club cannot create", *ev(coachB["token"], club_id=clubA, kind="training", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1))))
refused("player cannot create an event", *ev(p1["token"], club_id=clubA, team_id=teamX, kind="training", title="t", starts_at=iso(day), ends_at=iso(day + timedelta(hours=1))))
s, d = http("PATCH", f"/rest/v1/team_events?id=eq.{e_tr['id']}", p1["token"], {"title": "hacked"}, prefer="return=representation")
ok("player cannot change an event", s < 300 and d == [], f"{s} {d}")

# ------------------------------------------------------------------ 2 visibility
q = f"team_events?club_id=eq.{clubA}&select=id"
_, v1 = get(q, p1["token"]); _, v2 = get(q, p2["token"]); _, vp = get(q, parent["token"])
_, vc = get(q, coach["token"]); _, vcb = get(q, coachB["token"]); _, vpb = get(q, pB["token"])
ok("player in the team sees team and club events, not the other team's", ids(v1) == {e_tr["id"], e_ma["id"], e_club["id"]}, v1)
ok("player in another team sees own team and club events only", ids(v2) == {e_y["id"], e_club["id"]}, v2)
ok("parent sees the same events as the child", ids(vp) == ids(v1), vp)
ok("coach sees all events of the club", ids(vc) == {e_tr["id"], e_ma["id"], e_club["id"], e_y["id"]}, vc)
ok("coach of another club sees nothing", vcb == [], vcb)
ok("player of another club sees nothing", vpb == [], vpb)
for t in ("team_events", "team_event_responses", "team_event_records"):
    s, d = http("GET", f"/rest/v1/{t}?select=id")
    ok(f"anon cannot read {t}", s >= 400 or d == [], f"{s} {d}")
    refused(f"anon is denied on {t} (no grant)", s, d)
refused("anon cannot insert an event", *http("POST", "/rest/v1/team_events", None, {"club_id": clubA, "kind": "training", "title": "t", "starts_at": iso(day), "ends_at": iso(day + timedelta(hours=1))}))
refused("anon cannot call totals", *rpc("get_team_event_response_totals", None, {"_event_ids": [e_tr["id"]]}))
refused("anon cannot call load", *rpc("get_my_team_load", None, {"_from": iso(now - timedelta(days=30)), "_to": iso(now + timedelta(days=30))}))
refused("internal audience helper is not callable by a player", *rpc("team_event_audience_includes", p1["token"], {"_club": clubA, "_team": teamX, "_user": p3["id"]}))

# ------------------------------------------------------------------ 3 responses
def respond(token, event, uid, response, comment=None):
    return http("POST", "/rest/v1/team_event_responses?on_conflict=event_id,user_id", token,
                {"event_id": event, "user_id": uid, "response": response, "comment": comment},
                prefer="return=representation,resolution=merge-duplicates")
s, d = respond(p1["token"], e_tr["id"], p1["id"], "yes", "Kommer")
ok("player answers own event", s in (200, 201) and d[0]["responded_by"] == p1["id"] and d[0]["club_id"] == clubA, f"{s} {d}")
s, d = respond(p1["token"], e_tr["id"], p1["id"], "maybe")
ok("player changes own answer", s in (200, 201) and d[0]["response"] == "maybe", f"{s} {d}")
refused("comment over 200 characters refused", *respond(p1["token"], e_tr["id"], p1["id"], "yes", "x" * 201))
refused("invalid answer refused", *respond(p1["token"], e_tr["id"], p1["id"], "perhaps"))
refused("player of another team cannot answer", *respond(p2["token"], e_tr["id"], p2["id"], "yes"), code="team_event_not_in_audience")
refused("player cannot answer for another player", *respond(p1["token"], e_tr["id"], p3["id"], "yes"))
refused("player of another club cannot answer", *respond(pB["token"], e_tr["id"], pB["id"], "yes"), code="team_event_not_in_audience")
s, d = respond(parent["token"], e_ma["id"], p1["id"], "yes")
ok("parent answers for own child", s in (200, 201) and d[0]["responded_by"] == parent["id"], f"{s} {d}")
refused("parent cannot answer for another child", *respond(parent["token"], e_tr["id"], p3["id"], "yes"))
refused("parent cannot answer for themselves", *respond(parent["token"], e_tr["id"], parent["id"], "yes"), code="team_event_not_in_audience")
refused("coach is not part of the audience", *respond(coach["token"], e_tr["id"], coach["id"], "yes"), code="team_event_not_in_audience")
s, d = respond(p3["token"], e_tr["id"], p3["id"], "no")
ok("second player answers", s in (200, 201), f"{s} {d}")
_, r1 = get(f"team_event_responses?event_id=eq.{e_tr['id']}&select=user_id,response", p1["token"])
ok("player reads only own answer, not who else answered", [r["user_id"] for r in r1] == [p1["id"]], r1)
_, rp = get(f"team_event_responses?select=user_id,event_id", parent["token"])
ok("parent reads only the child's answers", rp and all(r["user_id"] == p1["id"] for r in rp), rp)
_, r2 = get("team_event_responses?select=user_id", p2["token"]); _, rcb = get("team_event_responses?select=user_id", coachB["token"])
ok("other team's player and other club's coach read no answers", r2 == [] and rcb == [], f"{r2} {rcb}")
_, rc = get(f"team_event_responses?event_id=eq.{e_tr['id']}&select=user_id", coach["token"])
ok("coach reads all answers", {r["user_id"] for r in rc} == {p1["id"], p3["id"]}, rc)
s, tot = rpc("get_team_event_response_totals", p1["token"], {"_event_ids": [e_tr["id"], e_y["id"]]})
ok("player gets totals only, and only for visible events", s == 200 and len(tot) == 1 and (tot[0]["yes_count"], tot[0]["no_count"], tot[0]["maybe_count"], tot[0]["audience_count"]) == (0, 1, 1, 2), f"{s} {tot}")
s, tot = rpc("get_team_event_response_totals", coachB["token"], {"_event_ids": [e_tr["id"]]})
ok("other club gets no totals", s == 200 and tot == [], f"{s} {tot}")

e_dead = mk(club_id=clubA, team_id=teamX, kind="training", title="Deadline passed", starts_at=iso(now + timedelta(days=2)), ends_at=iso(now + timedelta(days=2, hours=1)), response_deadline=iso(now - timedelta(minutes=1)))
refused("answer after the deadline refused", *respond(p1["token"], e_dead["id"], p1["id"], "yes"), code="team_event_response_closed")
refused("parent answer after the deadline refused", *respond(parent["token"], e_dead["id"], p1["id"], "yes"), code="team_event_response_closed")
s, d = respond(coach["token"], e_dead["id"], p1["id"], "no")
ok("coach can register an answer after the deadline", s in (200, 201) and d[0]["responded_by"] == coach["id"], f"{s} {d}")
refused("player cannot change the answer after the deadline", *respond(p1["token"], e_dead["id"], p1["id"], "yes"), code="team_event_response_closed")
e_past = mk(club_id=clubA, team_id=teamX, kind="training", title="Past training", starts_at=iso(now - timedelta(days=1, minutes=90)), ends_at=iso(now - timedelta(days=1)))
refused("without a deadline, answers close at the start", *respond(p1["token"], e_past["id"], p1["id"], "yes"), code="team_event_response_closed")
e_can = mk(club_id=clubA, team_id=teamX, kind="training", title="To cancel", starts_at=iso(now + timedelta(days=3)), ends_at=iso(now + timedelta(days=3, hours=1)))
s, d = rpc("cancel_team_event", coach["token"], {"_event_id": e_can["id"], "_scope": "this", "_reason": "Bane lukket"})
ok("coach cancels one event", s == 200 and d[0]["cancelled_count"] == 1, f"{s} {d}")
refused("no answer on a cancelled event (player)", *respond(p1["token"], e_can["id"], p1["id"], "yes"), code="team_event_cancelled")
refused("no answer on a cancelled event (coach)", *respond(coach["token"], e_can["id"], p1["id"], "yes"), code="team_event_cancelled")
refused("player cannot cancel", *rpc("cancel_team_event", p1["token"], {"_event_id": e_tr["id"]}), code="not_authorized")

# ------------------------------------------------------------------ 4 records
def record(token, event, uid, **kw):
    return http("POST", "/rest/v1/team_event_records?on_conflict=event_id,user_id", token,
                {"event_id": event, "user_id": uid, **kw}, prefer="return=representation,resolution=merge-duplicates")
e_pm = mk(club_id=clubA, team_id=teamX, kind="match", title="Past match", starts_at=iso(now - timedelta(days=2, hours=2)), ends_at=iso(now - timedelta(days=2)), opponent="AB", home_away="away", goals_for=2, goals_against=1)
refused("player cannot mark own attendance", *record(p1["token"], e_past["id"], p1["id"], status="present"))
s, d = record(coach["token"], e_past["id"], p1["id"], status="present")
ok("coach records attendance", s in (200, 201) and d[0]["recorded_by"] == coach["id"] and d[0]["rpe_source"] is None, f"{s} {d}")
rec_p1 = d[0]["id"]
assert record(coach["token"], e_past["id"], p3["id"], status="absent")[0] in (200, 201)
s, d = record(coach["token"], e_pm["id"], p1["id"], status="present", selected=True, minutes_played=60, rpe=8)
ok("coach sets squad, minutes and rpe with source coach", s in (200, 201) and d[0]["rpe_source"] == "coach" and d[0]["selected"] is True, f"{s} {d}")
assert record(coach["token"], e_pm["id"], p3["id"], status="late", selected=True, rpe=5)[0] in (200, 201)
refused("record for a player outside the team refused", *record(coach["token"], e_past["id"], p2["id"], status="present"), code="team_event_not_in_audience")
refused("record for a coach refused", *record(coach["token"], e_past["id"], coach["id"], status="present"), code="team_event_not_in_audience")
refused("minutes above 200 refused", *record(coach["token"], e_pm["id"], p1["id"], minutes_played=201))
refused("coach of another club cannot record", *record(coachB["token"], e_past["id"], p1["id"], status="absent"))
for field, value in (("status", "absent"), ("minutes_played", 90), ("selected", True), ("rpe", 3)):
    s, d = http("PATCH", f"/rest/v1/team_event_records?id=eq.{rec_p1}", p1["token"], {field: value}, prefer="return=representation")
    ok(f"player cannot change own {field} directly", s >= 400 or d == [], f"{s} {d}")
s, d = http("DELETE", f"/rest/v1/team_event_records?id=eq.{rec_p1}", p1["token"], prefer="return=representation")
ok("player cannot delete own record", s >= 400 or d == [], f"{s} {d}")
_, chk = get(f"team_event_records?id=eq.{rec_p1}&select=status,minutes_played,selected,rpe", coach["token"])
ok("record is unchanged after the player's attempts", chk == [{"status": "present", "minutes_played": None, "selected": False, "rpe": None}], chk)
_, m1 = get("team_event_records?select=user_id", p1["token"]); _, mp = get("team_event_records?select=user_id", parent["token"])
_, m2 = get("team_event_records?select=user_id", p2["token"])
ok("player reads only own records", len(m1) == 2 and all(r["user_id"] == p1["id"] for r in m1), m1)
ok("parent reads only the child's records", len(mp) == 2 and all(r["user_id"] == p1["id"] for r in mp), mp)
ok("another player reads no records", m2 == [], m2)

refused("rpe before the coach marked attendance refused", *rpc("set_my_team_event_rpe", p2["token"], {"_event_id": e_past["id"], "_rpe": 5}), code="team_event_rpe_not_allowed")
refused("absent player cannot set rpe", *rpc("set_my_team_event_rpe", p3["token"], {"_event_id": e_past["id"], "_rpe": 5}), code="team_event_rpe_not_allowed")
refused("rpe outside 1-10 refused", *rpc("set_my_team_event_rpe", p1["token"], {"_event_id": e_past["id"], "_rpe": 11}), code="team_event_invalid_rpe")
assert record(coach["token"], e_tr["id"], p1["id"], status="present")[0] in (200, 201)
refused("rpe before the event has started refused", *rpc("set_my_team_event_rpe", p1["token"], {"_event_id": e_tr["id"], "_rpe": 5}), code="team_event_rpe_not_open")
s, d = rpc("set_my_team_event_rpe", p1["token"], {"_event_id": e_past["id"], "_rpe": 6})
ok("present player sets own rpe, source player, coach stays recorder", s == 200 and d["rpe"] == 6 and d["rpe_source"] == "player" and d["recorded_by"] == coach["id"] and d["status"] == "present", f"{s} {d}")
s, d = record(coach["token"], e_past["id"], p1["id"], status="late")
ok("coach changing status keeps the player's rpe and source", s in (200, 201) and d[0]["rpe"] == 6 and d[0]["rpe_source"] == "player", f"{s} {d}")
s, d = record(coach["token"], e_pm["id"], p3["id"], rpe=7)
ok("coach changing rpe sets source coach", s in (200, 201) and d[0]["rpe_source"] == "coach", f"{s} {d}")

# ------------------------------------------------------------------ 5 load
assert record(coach["token"], e_past["id"], p3["id"], status="absent", rpe=4)[0] in (200, 201)
rng = {"_from": iso(now - timedelta(days=7)), "_to": iso(now)}
s, load = rpc("get_team_load", coach["token"], {"_club_id": clubA, "_team_id": teamX, **rng})
by = {(r["user_id"], r["event_id"]): r for r in (load if s == 200 else [])}
ok("load: training = rpe x event length (6 x 90)", s == 200 and by[(p1["id"], e_past["id"])]["minutes"] == 90 and by[(p1["id"], e_past["id"])]["load"] == 540, f"{s} {load}")
ok("load: match = rpe x minutes played (8 x 60)", s == 200 and by[(p1["id"], e_pm["id"])]["minutes"] == 60 and by[(p1["id"], e_pm["id"])]["load"] == 480, load)
ok("load: match without minutes uses event length (7 x 120)", s == 200 and by[(p3["id"], e_pm["id"])]["minutes"] == 120 and by[(p3["id"], e_pm["id"])]["load"] == 840, load)
ok("load: none when absent even with rpe", s == 200 and by[(p3["id"], e_past["id"])]["load"] is None, load)
ok("load returns raw values only", s == 200 and set(load[0].keys()) == {"user_id", "event_id", "team_id", "kind", "starts_at", "ends_at", "status", "rpe", "rpe_source", "minutes", "load"}, load[:1])
s, ly = rpc("get_team_load", coach["token"], {"_club_id": clubA, "_team_id": teamY, **rng})
ok("load for the other team is empty", s == 200 and ly == [], f"{s} {ly}")
refused("coach of another club cannot read load", *rpc("get_team_load", coachB["token"], {"_club_id": clubA, "_team_id": None, **rng}), code="not_authorized")
refused("player cannot read team load", *rpc("get_team_load", p1["token"], {"_club_id": clubA, "_team_id": teamX, **rng}), code="not_authorized")
s, mine = rpc("get_my_team_load", p1["token"], rng)
ok("player reads own load only", s == 200 and len(mine) == 2 and all(r["user_id"] == p1["id"] for r in mine) and sorted(r["load"] for r in mine) == [480, 540], f"{s} {mine}")
s, child = rpc("get_my_team_load", parent["token"], {**rng, "_athlete_id": p1["id"]})
ok("parent reads the child's load", s == 200 and len(child) == 2, f"{s} {child}")
refused("player cannot read another player's load", *rpc("get_my_team_load", p2["token"], {**rng, "_athlete_id": p1["id"]}), code="not_authorized")

# ------------------------------------------------------------------ 6 audience
s, aud = rpc("get_team_event_audience", coach["token"], {"_event_id": e_tr["id"]})
ok("audience of a team event: the team's players only", s == 200 and {a["user_id"] for a in aud} == {p1["id"], p3["id"]}, f"{s} {aud}")
s, aud = rpc("get_team_event_audience", coach["token"], {"_event_id": e_club["id"]})
ok("audience of a club event: all players, no coach or parent", s == 200 and {a["user_id"] for a in aud} == {p1["id"], p2["id"], p3["id"]}, f"{s} {aud}")
refused("player cannot list the audience", *rpc("get_team_event_audience", p1["token"], {"_event_id": e_tr["id"]}), code="not_authorized")
refused("coach of another club cannot list the audience", *rpc("get_team_event_audience", coachB["token"], {"_event_id": e_tr["id"]}), code="not_authorized")

# ------------------------------------------------------------------ 7 series across the last Sunday in March
series_args = {"_club_id": clubA, "_team_id": teamX, "_kind": "training", "_title": "Tirsdagstræning", "_first_date": "2027-03-16",
               "_start_time": "17:30", "_duration_minutes": 90, "_until": "2027-04-06", "_response_deadline_hours": 24}
s, ser = rpc("create_team_event_series", coach["token"], series_args)
starts = [r["starts_at"][:16] for r in ser] if s == 200 else []
ok("series: four weekly events with one series id", s == 200 and len(ser) == 4 and len({r["series_id"] for r in ser}) == 1 and ser[0]["series_id"], f"{s} {ser}")
ok("series keeps 17:30 local time across 28 March 2027 (UTC 16:30 then 15:30)", starts == ["2027-03-16T16:30", "2027-03-23T16:30", "2027-03-30T15:30", "2027-04-06T15:30"], starts)
ok("series: end time and deadline follow the local time", s == 200 and ser[2]["ends_at"][:16] == "2027-03-30T17:00" and ser[2]["response_deadline"][:16] == "2027-03-29T15:30", ser[2:3])
s, so = rpc("create_team_event_series", coach["token"], {**series_args, "_time_zone": "UTC", "_until": "2027-03-16"})
ok("series: another time zone is respected", s == 200 and so[0]["starts_at"][:16] == "2027-03-16T17:30", f"{s} {so}")
refused("series: more than 60 events refused", *rpc("create_team_event_series", coach["token"], {**series_args, "_until": "2028-05-09"}), code="team_event_series_too_long")
s, s60 = rpc("create_team_event_series", coach["token"], {**series_args, "_title": "60", "_first_date": "2028-01-04", "_until": "2029-02-20"})
ok("series: exactly 60 events allowed", s == 200 and len(s60) == 60, f"{s} {len(s60) if s == 200 else s60}")
refused("series: unknown time zone refused", *rpc("create_team_event_series", coach["token"], {**series_args, "_time_zone": "Mars/Base"}), code="team_event_series_invalid_time_zone")
refused("series: player cannot create", *rpc("create_team_event_series", p1["token"], series_args), code="not_authorized")
refused("series: coach of another club cannot create", *rpc("create_team_event_series", coachB["token"], series_args), code="not_authorized")
_, n = get(f"team_events?club_id=eq.{clubA}&title=eq.Tirsdagstr%C3%A6ning&select=id", coach["token"])
ok("a refused series leaves nothing behind", len(n) == 5, len(n))

# ------------------------------------------------------------------ 8 delete / cancel
assert record(coach["token"], ser[2]["id"], p1["id"], selected=True)[0] in (200, 201)
assert respond(p1["token"], ser[3]["id"], p1["id"], "yes")[0] in (200, 201)
refused("player cannot delete an event", *rpc("delete_team_event", p1["token"], {"_event_id": ser[1]["id"], "_scope": "following"}), code="not_authorized")
s, d = http("DELETE", f"/rest/v1/team_events?id=eq.{ser[0]['id']}", coach["token"], prefer="return=representation")
ok("events cannot be deleted directly, only through the function", s >= 400 or d == [], f"{s} {d}")
s, d = rpc("delete_team_event", coach["token"], {"_event_id": ser[1]["id"], "_scope": "following", "_reason": "Sæson slut"})
ok("delete this and following: 2 deleted, the one with records cancelled", s == 200 and d[0] == {"cancelled_count": 1, "deleted_count": 2}, f"{s} {d}")
_, left = get(f"team_events?series_id=eq.{ser[0]['series_id']}&select=id,cancelled_at,cancel_reason&order=starts_at", coach["token"])
ok("first event stays, event with records is kept as cancelled", [r["id"] for r in left] == [ser[0]["id"], ser[2]["id"]] and left[0]["cancelled_at"] is None and left[1]["cancelled_at"] and left[1]["cancel_reason"] == "Sæson slut", left)
s, d = rpc("delete_team_event", coach["token"], {"_event_id": e_pm["id"]})
ok("delete one event with records cancels it", s == 200 and d[0] == {"cancelled_count": 1, "deleted_count": 0}, f"{s} {d}")
s, d = rpc("cancel_team_event", coach["token"], {"_event_id": s60[0]["id"], "_scope": "following"})
ok("cancel this and following cancels the whole series", s == 200 and d[0]["cancelled_count"] == 60, f"{s} {d}")
s, d = rpc("delete_team_event", coach["token"], {"_event_id": s60[30]["id"], "_scope": "following"})
ok("delete following removes the 30 later events without records", s == 200 and d[0] == {"cancelled_count": 0, "deleted_count": 30}, f"{s} {d}")
refused("coach of another club cannot delete", *rpc("delete_team_event", coachB["token"], {"_event_id": ser[0]["id"]}), code="not_authorized")

# ------------------------------------------------------------------ 9 export and account deletion
def fn(name, token, body=None): return http("POST", f"/functions/v1/{name}", token, body or {})
s, exp = fn("export-my-data", p1["token"])
ok("export contains the player's answers and records", s == 200 and len(exp["data"]["team_event_responses"]) >= 3 and len(exp["data"]["team_event_records"]) >= 3
   and all(r["user_id"] == p1["id"] for r in exp["data"]["team_event_responses"] + exp["data"]["team_event_records"]), f"{s} {str(exp)[:300]}")
s, dry = fn("account-deletion-dry-run", p3["token"])
ok("deletion preview runs", s == 200, f"{s} {str(dry)[:200]}")
before = svc("GET", f"/rest/v1/team_event_records?user_id=eq.{p1['id']}&select=id")
s, d = fn("delete-my-account", p3["token"], {"confirmation": "DELETE MY ACCOUNT"})
ok("player deletes own account", s == 200, f"{s} {str(d)[:300]}")
left_r = svc("GET", f"/rest/v1/team_event_responses?user_id=eq.{p3['id']}&select=id")
left_c = svc("GET", f"/rest/v1/team_event_records?user_id=eq.{p3['id']}&select=id")
ok("the deleted player's answers and records are gone", left_r == [] and left_c == [], f"{left_r} {left_c}")
ok("other players' records are untouched", svc("GET", f"/rest/v1/team_event_records?user_id=eq.{p1['id']}&select=id") == before)
s, d = fn("delete-my-account", parent["token"], {"confirmation": "DELETE MY ACCOUNT"})
row = svc("GET", f"/rest/v1/team_event_responses?event_id=eq.{e_ma['id']}&user_id=eq.{p1['id']}&select=response,responded_by")
ok("deleted parent: the child's answer stays, responded_by is anonymized", s == 200 and row == [{"response": "yes", "responded_by": None}], f"{s} {row}")
s, d = fn("delete-my-account", coach["token"], {"confirmation": "DELETE MY ACCOUNT"})
evs = svc("GET", f"/rest/v1/team_events?club_id=eq.{clubA}&select=id,created_by")
recs = svc("GET", f"/rest/v1/team_event_records?club_id=eq.{clubA}&select=recorded_by,status,rpe,rpe_source")
resp = svc("GET", f"/rest/v1/team_event_responses?event_id=eq.{e_dead['id']}&select=responded_by,response")
ok("deleted coach: events stay, created_by is anonymized", s == 200 and len(evs) > 5 and all(e["created_by"] is None for e in evs), f"{s} {evs[:2]}")
ok("deleted coach: records stay with their values, recorded_by is anonymized", len(recs) >= 3 and all(r["recorded_by"] is None for r in recs) and any(r["rpe_source"] == "player" for r in recs), recs)
ok("deleted coach: answer registered by the coach stays, responded_by is anonymized", resp == [{"responded_by": None, "response": "no"}], resp)

# ------------------------------------------------------------------ 10 club removal cascades
svc("DELETE", f"/rest/v1/club_team_members?team_id=in.({teamX},{teamY})", prefer="return=minimal")
# The existing 30-day grace rule guards club removal: mark the test club as deactivated long ago.
svc("PATCH", f"/rest/v1/clubs?id=eq.{clubA}", {"deleted_at": iso(now - timedelta(days=31))}, prefer="return=minimal")
s, d = http("DELETE", f"/rest/v1/clubs?id=eq.{clubA}", SRK, key=SRK, prefer="return=representation")
gone = [svc("GET", f"/rest/v1/{t}?club_id=eq.{clubA}&select=id") for t in ("team_events", "team_event_responses", "team_event_records")]
ok("deleting the club removes its events, answers and records", s < 300 and gone == [[], [], []], f"{s} {str(d)[:200]} {gone}")

failed = [n for n, c in checks if not c]
print(f"\n{len(checks) - len(failed)} of {len(checks)} checks passed")
sys.exit(1 if failed else 0)
