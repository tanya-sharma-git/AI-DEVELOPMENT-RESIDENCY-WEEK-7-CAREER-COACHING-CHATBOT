#!/usr/bin/env python3
"""
merge_wages.py  -  Career Coach chatbot, data prep

WHAT THIS DOES (plain words):
  1. Reads every job in the O*NET Turtle file (Occupation.ttl) and notes its
     ID record and its SOC code (e.g. "29-1141.00").
  2. Reads the BLS wage spreadsheet (national_M2025_dl.xlsx) and notes each
     job's pay, keyed by its 6-digit SOC code (e.g. "29-1141").
  3. Matches the two on the first 6 digits of the code, and writes a new
     Turtle file (wages.ttl) that attaches each job's pay onto its O*NET record.

Run:
  python3 -I scripts/merge_wages.py <Occupation.ttl> <national_M2025_dl.xlsx> <out wages.ttl>
"""
import sys, re, zipfile, xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def read_bls(xlsx_path):
    """Return {6-digit SOC code: {annual, hourly, employment}} from the BLS xlsx."""
    z = ET.XML  # noqa (keep import tidy)
    zf = zipfile.ZipFile(xlsx_path)
    shared = []
    if "xl/sharedStrings.xml" in zf.namelist():
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
        for si in root.findall(f"{NS}si"):
            shared.append("".join(t.text or "" for t in si.iter(f"{NS}t")))
    root = ET.fromstring(zf.read("xl/worksheets/sheet1.xml"))

    def colnum(ref):
        s = 0
        for ch in re.match(r"[A-Z]+", ref).group():
            s = s * 26 + (ord(ch) - 64)
        return s - 1

    rows = []
    for row in root.iter(f"{NS}row"):
        cells = {}
        for c in row.findall(f"{NS}c"):
            v = c.find(f"{NS}v")
            val = "" if v is None else v.text
            if c.get("t") == "s" and val not in (None, ""):
                val = shared[int(val)]
            cells[colnum(c.get("r"))] = val
        if cells:
            rows.append([cells.get(i, "") for i in range(max(cells) + 1)])

    header = rows[0]
    ci = {name: i for i, name in enumerate(header)}
    out = {}
    for r in rows[1:]:
        code = r[ci["OCC_CODE"]] if "OCC_CODE" in ci else ""
        if not re.match(r"^\d{2}-\d{4}$", str(code)):
            continue  # skip summary rows, keep only real 6-digit jobs
        out[code] = {
            "annual": r[ci.get("A_MEDIAN", -1)],
            "hourly": r[ci.get("H_MEDIAN", -1)],
            "employment": r[ci.get("TOT_EMP", -1)],
            "title": r[ci.get("OCC_TITLE", -1)],
        }
    return out


def read_onet(ttl_path):
    """Return list of (occupation_uri, soc_code, title) from Occupation.ttl."""
    jobs = []
    cur_uri = None
    cur_soc = None
    cur_title = None
    subj = re.compile(r"^<(Occupation/[^>]+)> a :Occupation")
    soc = re.compile(r':onetSOCCode "([^"]+)"')
    title = re.compile(r':title "([^"]+)"')
    with open(ttl_path, encoding="utf-8", errors="replace") as f:
        for line in f:
            m = subj.match(line)
            if m:
                if cur_uri and cur_soc:
                    jobs.append((cur_uri, cur_soc, cur_title))
                cur_uri, cur_soc, cur_title = m.group(1), None, None
                continue
            if cur_uri and cur_soc is None:
                m = soc.search(line)
                if m:
                    cur_soc = m.group(1)
            if cur_uri and cur_title is None:
                m = title.search(line)
                if m:
                    cur_title = m.group(1)
        if cur_uri and cur_soc:
            jobs.append((cur_uri, cur_soc, cur_title))
    return jobs


def is_num(x):
    try:
        float(str(x))
        return True
    except (TypeError, ValueError):
        return False


def main():
    onet_ttl, bls_xlsx, out_ttl = sys.argv[1], sys.argv[2], sys.argv[3]
    bls = read_bls(bls_xlsx)
    jobs = read_onet(onet_ttl)

    matched = skipped = 0
    lines = [
        "# Career Coach: wage facts merged from BLS OEWS May 2025 onto O*NET 31.0 jobs.",
        "# Matched on the first 6 digits of the SOC code. Wage data: U.S. BLS OEWS.",
        "PREFIX cc: <https://career-coach.local/schema/>",
        "PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>",
        "BASE <https://www.onetcenter.org/rdf/resources/onet/>",
        "",
    ]
    for uri, soc, _title in jobs:
        soc6 = soc.split(".")[0]
        w = bls.get(soc6)
        if not w or not is_num(w["annual"]):
            skipped += 1
            continue
        matched += 1
        facts = [f'  cc:medianAnnualWage "{int(float(w["annual"]))}"^^xsd:integer']
        if is_num(w["hourly"]):
            facts.append(f'  cc:medianHourlyWage "{w["hourly"]}"^^xsd:decimal')
        if is_num(w["employment"]):
            facts.append(f'  cc:totalEmployment "{int(float(w["employment"]))}"^^xsd:integer')
        facts.append('  cc:wageSource "BLS OEWS May 2025"')
        facts.append(f'  cc:wageSOCCode "{soc6}"')
        lines.append(f"<{uri}>")
        lines.append(" ;\n".join(facts) + " .")
        lines.append("")

    with open(out_ttl, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"O*NET jobs read:        {len(jobs)}")
    print(f"BLS wage rows read:     {len(bls)}")
    print(f"Jobs given a wage:      {matched}")
    print(f"Jobs with no wage:      {skipped}")
    print(f"Wrote: {out_ttl}")


if __name__ == "__main__":
    main()
