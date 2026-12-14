#!/usr/bin/env python3
"""
build_graph.py  -  Career Coach chatbot, data prep (step 2 of the service layer)

WHAT THIS DOES (plain words):
  The full O*NET Turtle data is 508 MB, most of it detailed rating numbers the app
  doesn't use. This script walks that knowledge graph and writes ONE focused graph
  (careers.ttl) holding every job plus only the facts the chatbot answers from:
  title, O*NET code, description, typical education, a few core tasks, related jobs,
  and wages. Same RDF/Turtle format, small enough to load and deploy.

Run:
  python3 -I scripts/build_graph.py

Reads from data/onet/db_31_0_turtle/ and data/wages.ttl ; writes data/careers.ttl
"""
import os, re, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TTL = os.path.join(ROOT, "data", "onet", "db_31_0_turtle")
WAGES = os.path.join(ROOT, "data", "wages.ttl")
OUT = os.path.join(ROOT, "data", "careers.ttl")

MAX_TASKS = 10      # keep the most relevant core tasks, not all of them
MAX_RELATED = 6     # a few related jobs, not a long list


def occupations():
    """Each O*NET job: its id, SOC code, title, description, task ids, related-link ids."""
    RE_SUBJ = re.compile(r"^<(Occupation/[0-9a-f-]+)> a :Occupation")
    RE_CODE = re.compile(r':onetSOCCode "([^"]+)"')
    RE_TITLE = re.compile(r':title "((?:[^"\\]|\\.)*)"')
    RE_DESC = re.compile(r':description "((?:[^"\\]|\\.)*)"')
    RE_TASK = re.compile(r"<(Task/[0-9a-f-]+)>")
    RE_REL = re.compile(r"<(RelatedOccupationLinkage/[0-9a-f-]+)>")
    cur = None
    with open(os.path.join(TTL, "Occupation.ttl"), encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_SUBJ.match(line)
            if m:
                if cur:
                    yield cur
                cur = {"uri": m.group(1), "code": None, "title": None, "desc": None,
                       "tasks": [], "rels": []}
                continue
            if cur is None:
                continue
            if cur["code"] is None:
                mm = RE_CODE.search(line)
                if mm:
                    cur["code"] = mm.group(1)
            if cur["title"] is None:
                mm = RE_TITLE.search(line)
                if mm:
                    cur["title"] = mm.group(1)
            if cur["desc"] is None:
                mm = RE_DESC.search(line)
                if mm:
                    cur["desc"] = mm.group(1)
            cur["tasks"].extend(RE_TASK.findall(line))
            cur["rels"].extend(RE_REL.findall(line))
    if cur:
        yield cur


def task_text():
    """Task id -> (text, is_core)."""
    out = {}
    RE_S = re.compile(r"^<(Task/[0-9a-f-]+)> a :Task")
    RE_T = re.compile(r':task "((?:[^"\\]|\\.)*)"')
    RE_TYPE = re.compile(r':taskType "([^"]*)"')
    cur = None
    with open(os.path.join(TTL, "Task.ttl"), encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_S.match(line)
            if m:
                cur = m.group(1)
                out[cur] = ["", False]
                continue
            if cur is None:
                continue
            mm = RE_T.search(line)
            if mm:
                out[cur][0] = mm.group(1)
            mt = RE_TYPE.search(line)
            if mt:
                out[cur][1] = (mt.group(1) == "Core")
    return out


def related_links():
    """RelatedOccupationLinkage id -> (occupation uri, order index)."""
    out = {}
    RE_S = re.compile(r"^<(RelatedOccupationLinkage/[0-9a-f-]+)>")
    RE_REF = re.compile(r":refersTo <(Occupation/[0-9a-f-]+)>")
    RE_IDX = re.compile(r":relatedIndex (\d+)")
    cur = None
    with open(os.path.join(TTL, "RelatedOccupationLinkage.ttl"), encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_S.match(line)
            if m:
                cur = m.group(1)
                out[cur] = {"occ": None, "idx": 999}
                continue
            if cur is None:
                continue
            mm = RE_REF.search(line)
            if mm:
                out[cur]["occ"] = mm.group(1)
            mi = RE_IDX.search(line)
            if mi:
                out[cur]["idx"] = int(mi.group(1))
    return out


def jobzone_by_uuid():
    """occupation UUID -> education text (via JobZoneRating -> JobZone)."""
    # JobZone id -> {name, education}
    zones = {}
    RE_S = re.compile(r"^<(JobZone/[0-9a-f-]+)> a :JobZone")
    RE_NAME = re.compile(r':name "((?:[^"\\]|\\.)*)"')
    RE_EDU = re.compile(r':education "((?:[^"\\]|\\.)*)"')
    cur = None
    with open(os.path.join(TTL, "JobZone.ttl"), encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_S.match(line)
            if m:
                cur = m.group(1); zones[cur] = {"name": "", "edu": ""}; continue
            if cur is None:
                continue
            mn = RE_NAME.search(line)
            if mn:
                zones[cur]["name"] = mn.group(1)
            me = RE_EDU.search(line)
            if me:
                zones[cur]["edu"] = me.group(1)
    # JobZoneRating subject UUID == occupation UUID; it refersTo a JobZone
    out = {}
    RE_JZR = re.compile(r"^<JobZoneRating/([0-9a-f-]+)>")
    RE_REF = re.compile(r":refersTo <(JobZone/[0-9a-f-]+)>")
    cur = None
    with open(os.path.join(TTL, "JobZoneRating.ttl"), encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_JZR.match(line)
            if m:
                cur = m.group(1); continue
            if cur is None:
                continue
            mm = RE_REF.search(line)
            if mm and cur not in out:
                z = zones.get(mm.group(1), {})
                out[cur] = {"name": z.get("name", ""), "edu": z.get("edu", "")}
    return out


def wages_by_uri():
    out = {}
    RE_S = re.compile(r"^<(Occupation/[0-9a-f-]+)>")
    RE_A = re.compile(r'cc:medianAnnualWage "(\d+)"')
    RE_H = re.compile(r'cc:medianHourlyWage "([0-9.]+)"')
    cur = None
    with open(WAGES, encoding="utf-8", errors="replace") as f:
        for line in f:
            m = RE_S.match(line)
            if m:
                cur = m.group(1); out[cur] = {}; continue
            if cur is None:
                continue
            ma = RE_A.search(line)
            if ma:
                out[cur]["annual"] = ma.group(1)
            mh = RE_H.search(line)
            if mh:
                out[cur]["hourly"] = mh.group(1)
    return out


def esc(s):
    """Escape a value for a Turtle double-quoted string on one line."""
    if s is None:
        return ""
    s = s.replace("\\", "\\\\").replace('"', '\\"')
    s = s.replace("\n", " ").replace("\r", " ")
    return s


def main():
    sys.stderr.write("Reading tasks...\n");        tasks = task_text()
    sys.stderr.write("Reading related links...\n"); rels = related_links()
    sys.stderr.write("Reading education...\n");      edu = jobzone_by_uuid()
    sys.stderr.write("Reading wages...\n");          wages = wages_by_uri()
    sys.stderr.write("Reading occupations + writing graph...\n")

    occ_by_uri = {}
    all_occ = list(occupations())
    for o in all_occ:
        occ_by_uri[o["uri"]] = o

    n = with_wage = with_edu = 0
    lines = [
        "# Career Coach focused knowledge graph.",
        "# Built from O*NET 31.0 (jobs, tasks, education, related jobs) + BLS OEWS May 2025 wages.",
        "# All jobs; only the fields the chatbot answers from. Detailed rating data is left out",
        "# (as Morgan did). Source of truth: the full O*NET Turtle + data/wages.ttl.",
        "PREFIX cc: <https://career-coach.local/schema/>",
        "PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>",
        "BASE <https://www.onetcenter.org/rdf/resources/onet/>",
        "",
    ]
    for o in all_occ:
        if not o["code"] or not o["title"]:
            continue
        n += 1
        uuid = o["uri"].split("/", 1)[1]
        facts = [
            f'  cc:onetSOCCode "{esc(o["code"])}"',
            f'  cc:title "{esc(o["title"])}"',
        ]
        if o["desc"]:
            facts.append(f'  cc:description "{esc(o["desc"])}"')
        e = edu.get(uuid)
        if e and e.get("edu"):
            with_edu += 1
            facts.append(f'  cc:jobZone "{esc(e["name"])}"')
            facts.append(f'  cc:typicalEducation "{esc(e["edu"])}"')
        # core tasks first, capped
        core = [tasks[t][0] for t in o["tasks"] if t in tasks and tasks[t][1] and tasks[t][0]]
        extra = [tasks[t][0] for t in o["tasks"] if t in tasks and not tasks[t][1] and tasks[t][0]]
        chosen = (core + extra)[:MAX_TASKS]
        for tx in chosen:
            facts.append(f'  cc:task "{esc(tx)}"')
        # related jobs, in O*NET's order, capped
        rl = [rels[r] for r in o["rels"] if r in rels and rels[r]["occ"]]
        rl.sort(key=lambda x: x["idx"])
        for r in rl[:MAX_RELATED]:
            target = occ_by_uri.get(r["occ"])
            if target and target["title"] and target["code"]:
                facts.append(f'  cc:relatedOccupation "{esc(target["title"])} ({esc(target["code"])})"')
        w = wages.get(o["uri"])
        if w and w.get("annual"):
            with_wage += 1
            facts.append(f'  cc:medianAnnualWage "{w["annual"]}"^^xsd:integer')
            if w.get("hourly"):
                facts.append(f'  cc:medianHourlyWage "{w["hourly"]}"^^xsd:decimal')
        lines.append(f"<{o['uri']}>")
        lines.append(" ;\n".join(facts) + " .")
        lines.append("")

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Jobs written:        {n}")
    print(f"  with wages:        {with_wage}")
    print(f"  with education:    {with_edu}")
    print(f"Wrote: {OUT}")


if __name__ == "__main__":
    main()
