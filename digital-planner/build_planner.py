#!/usr/bin/env python3
"""
2027 Digital Planner generator.

Builds a fully hyperlinked, landscape (iPad 4:3) PDF planner for apps such as
GoodNotes, Notability, Noteshelf, Xodo or any PDF reader.

    pip install pymupdf
    python build_planner.py            # builds every theme into ./dist
    python build_planner.py linen      # builds one theme

Every page has a tab rail (Index, Year, 12 months, Goals, Notes) and a
breadcrumb trail. Every date on every calendar links to its daily page,
every week number links to its weekly page.
"""
import calendar
import datetime as dt
import os
import sys

import pymupdf as fitz

YEAR = 2027
W, H = 1024, 768                      # 4:3 landscape, iPad-friendly
M = 44                                # left margin
RAIL_W = 66
RAIL_X = W - RAIL_W
CR = RAIL_X - 30                      # content right edge
CT = 84                               # content top
CB = H - 38                           # content bottom

FONT_DIR = "/usr/share/fonts/opentype/inter"
FONT_FILES = {
    "thin": "InterDisplay-Thin.otf",
    "xlight": "InterDisplay-ExtraLight.otf",
    "light": "InterDisplay-Light.otf",
    "disp": "InterDisplay-Regular.otf",
    "reg": "Inter-Regular.otf",
    "med": "Inter-Medium.otf",
    "semi": "Inter-SemiBold.otf",
    "ital": "InterDisplay-LightItalic.otf",
}
FONTS = {k: fitz.Font(fontfile=os.path.join(FONT_DIR, v)) for k, v in FONT_FILES.items()}


def hx(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) / 255 for i in (0, 2, 4))


THEMES = {
    "linen": dict(
        name="Linen",
        bg=hx("F6F2EB"), card=hx("FCFAF6"), rail=hx("EDE7DC"),
        ink=hx("22201C"), soft=hx("4A463F"), muted=hx("9A9387"), faint=hx("C9C1B3"),
        line=hx("E2DACC"), dot=hx("CFC6B6"),
        accent=hx("C2643F"), accent_ink=hx("FFFFFF"), accent_soft=hx("F1DED3"),
        sage=hx("7F9A86"), weekend=hx("F0EBE2"),
        pixels=[hx("C2643F"), hx("E3A06B"), hx("E9CF8E"), hx("9DB8A4"), hx("6E8AA6")],
    ),
    "midnight": dict(
        name="Midnight",
        bg=hx("14161B"), card=hx("1B1E25"), rail=hx("0F1115"),
        ink=hx("EDE9E2"), soft=hx("C3BFB8"), muted=hx("80848D"), faint=hx("4A4E57"),
        line=hx("2A2E37"), dot=hx("3A3F49"),
        accent=hx("E6976F"), accent_ink=hx("14161B"), accent_soft=hx("3A2A24"),
        sage=hx("8FB39A"), weekend=hx("181B21"),
        pixels=[hx("E6976F"), hx("EBBE7A"), hx("D9D3A0"), hx("8FB39A"), hx("7C9CC4")],
    ),
    "sage": dict(
        name="Sage",
        bg=hx("EEF1EC"), card=hx("F8FAF6"), rail=hx("E1E7DF"),
        ink=hx("1E2420"), soft=hx("434C46"), muted=hx("8A948D"), faint=hx("BCC6BF"),
        line=hx("D6DDD6"), dot=hx("C3CCC5"),
        accent=hx("4F7A63"), accent_ink=hx("FFFFFF"), accent_soft=hx("D7E4DB"),
        sage=hx("B07A55"), weekend=hx("E6EBE5"),
        pixels=[hx("4F7A63"), hx("8DB39A"), hx("E3D49A"), hx("D9A27E"), hx("A9798F")],
    ),
}

MONTHS = [calendar.month_name[i] for i in range(1, 13)]
MON3 = [m[:3].upper() for m in MONTHS]
WD = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

# ---------------------------------------------------------------- page plan
FIRST_MONDAY = dt.date(YEAR, 1, 1) - dt.timedelta(days=dt.date(YEAR, 1, 1).weekday())
WEEKS = []
d = FIRST_MONDAY
while d.year <= YEAR and d <= dt.date(YEAR, 12, 31):
    WEEKS.append(d)
    d += dt.timedelta(days=7)


def week_of(day):
    return (day - FIRST_MONDAY).days // 7 + 1


def in_year(day):
    return day.year == YEAR


PAGES = []
P = {}
TOC = []


def add(key, kind, **kw):
    P[key] = len(PAGES)
    PAGES.append((kind, kw))


add("cover", "cover")
add("index", "index")
add("howto", "howto")
add("year", "year")
add("goals", "goals")
add("pixels", "pixels")
for m in range(1, 13):
    add(("month", m), "month", m=m)
    add(("habits", m), "habits", m=m)
    for day_n in range(1, calendar.monthrange(YEAR, m)[1] + 1):
        day = dt.date(YEAR, m, day_n)
        if day.weekday() == 0 or day == dt.date(YEAR, 1, 1):
            add(("week", week_of(day)), "week", w=week_of(day))
        add(("day", day), "day", d=day)
add("notes", "notes_index")
NOTE_PAGES = 16
for i in range(1, NOTE_PAGES + 1):
    add(("note", i), "note", i=i)


# ---------------------------------------------------------------- canvas
class Canvas:
    def __init__(self, page, t):
        self.page, self.t = page, t
        self.sh = page.new_shape()
        self.writers = {}
        self.links = []

    # shapes --------------------------------------------------------------
    def rect(self, r, fill=None, stroke=None, w=0.8, radius=0):
        r = fitz.Rect(r)
        if radius:
            self.sh.draw_rect(r, radius=(min(0.5, radius / r.width), min(0.5, radius / r.height)))
        else:
            self.sh.draw_rect(r)
        self.sh.finish(fill=fill, color=stroke, width=w)

    def line(self, x1, y1, x2, y2, color, w=0.7, dashes=None):
        self.sh.draw_line((x1, y1), (x2, y2))
        self.sh.finish(color=color, width=w, dashes=dashes, lineCap=1)

    def circle(self, cx, cy, r, fill=None, stroke=None, w=0.8):
        self.sh.draw_circle((cx, cy), r)
        self.sh.finish(fill=fill, color=stroke, width=w)

    def dots(self, x0, y0, x1, y1, step=16, color=None, size=1.5):
        color = color or self.t["dot"]
        y = y0
        any_ = False
        while y <= y1 + 0.1:
            x = x0
            while x <= x1 + 0.1:
                self.sh.draw_line((x, y), (x + 0.01, y))
                any_ = True
                x += step
            y += step
        if any_:
            self.sh.finish(color=color, width=size, lineCap=1)

    def hlines(self, x0, x1, y0, y1, step, color=None, w=0.6):
        color = color or self.t["line"]
        y = y0
        while y <= y1 + 0.1:
            self.sh.draw_line((x0, y), (x1, y))
            y += step
        self.sh.finish(color=color, width=w)

    def checkbox(self, x, y, s=10, color=None):
        self.rect((x, y, x + s, y + s), stroke=color or self.t["faint"], w=0.9, radius=2.2)

    # text ----------------------------------------------------------------
    def width(self, s, font="reg", size=10, track=0):
        return FONTS[font].text_length(s, fontsize=size) + track * max(0, len(s) - 1)

    def text(self, x, y, s, font="reg", size=10, color=None, align="left", track=0):
        color = tuple(color or self.t["ink"])
        w = self.width(s, font, size, track)
        if align == "center":
            x -= w / 2
        elif align == "right":
            x -= w
        tw = self.writers.get(color)
        if tw is None:
            tw = self.writers[color] = fitz.TextWriter(self.page.rect)
        if track:
            for ch in s:
                tw.append((x, y), ch, font=FONTS[font], fontsize=size)
                x += FONTS[font].text_length(ch, fontsize=size) + track
        else:
            tw.append((x, y), s, font=FONTS[font], fontsize=size)
        return w

    def label(self, x, y, s, color=None, align="left", size=7.5):
        return self.text(x, y, s.upper(), "semi", size, color or self.t["muted"], align, track=1.3)

    # links ---------------------------------------------------------------
    def link(self, r, key):
        if key in P:
            self.links.append((fitz.Rect(r), P[key]))

    def finish(self):
        self.sh.commit()
        for color, tw in self.writers.items():
            tw.write_text(self.page, color=color)
        for r, pno in self.links:
            self.page.insert_link({"kind": fitz.LINK_GOTO, "from": r, "page": pno,
                                   "to": fitz.Point(0, 0), "zoom": 0})


# ---------------------------------------------------------------- chrome
def chrome(c, active=None, crumbs=()):
    t = c.t
    c.rect((0, 0, W, H), fill=t["bg"])
    c.rect((RAIL_X, 0, W, H), fill=t["rail"])
    items = [("INDEX", "index"), ("YEAR", "year")] + \
            [(MON3[i], ("month", i + 1)) for i in range(12)] + \
            [("GOALS", "goals"), ("NOTES", "notes")]
    top, bottom = 26, H - 26
    gap = 10
    step = (bottom - top - 2 * gap) / len(items)
    y = top
    for i, (lab, key) in enumerate(items):
        if i in (2, 14):
            y += gap
        r = fitz.Rect(RAIL_X + 9, y + 3, W - 9, y + step - 3)
        on = key == active
        if on:
            c.rect(r, fill=t["accent"], radius=9)
        c.text(r.x0 + r.width / 2, r.y0 + r.height / 2 + 3.2, lab, "semi", 8.2,
               t["accent_ink"] if on else t["muted"], "center", track=1.1)
        c.link(r, key)
        y += step
    # breadcrumb
    x = M
    for i, (lab, key) in enumerate(crumbs):
        if i:
            x += c.text(x + 8, 46, "/", "reg", 9, t["faint"]) + 16
        last = i == len(crumbs) - 1
        w = c.text(x, 46, lab.upper(), "semi", 8, t["ink"] if last else t["muted"], track=1.3)
        if key:
            c.link((x - 4, 32, x + w + 4, 54), key)
        x += w


def nav_arrows(c, prev_key, next_key, y=46):
    t = c.t
    x = CR
    for sym, key in (("→", next_key), ("←", prev_key)):
        r = fitz.Rect(x - 30, y - 17, x, y + 7)
        ok = key in P
        c.rect(r, stroke=t["line"], w=0.8, radius=12, fill=t["card"])
        c.text(r.x0 + 15, y - 1.2, sym, "med", 11, t["ink"] if ok else t["faint"], "center")
        if ok:
            c.link(r, key)
        x -= 36
    return x


def chip(c, x, y, s, key, right=False):
    t = c.t
    w = c.width(s.upper(), "semi", 7.5, 1.2) + 20
    if right:
        x -= w
    r = fitz.Rect(x, y - 17, x + w, y + 7)
    c.rect(r, fill=t["card"], stroke=t["line"], w=0.8, radius=12)
    c.label(x + 10, y - 2, s, t["soft"])
    c.link(r, key)
    return x if right else x + w


def card(c, r, title=None, radius=14):
    c.rect(r, fill=c.t["card"], stroke=c.t["line"], w=0.8, radius=radius)
    if title:
        c.label(r[0] + 16, r[1] + 22, title)


def title(c, s, sub=None, y=100):
    c.text(M - 2, y, s, "light", 40, c.t["ink"])
    if sub:
        c.text(M, y + 22, sub, "reg", 10.5, c.t["muted"])


# ---------------------------------------------------------------- mini calendar
def mini_cal(c, x, y, w, m, link_days=True, head=True, size=8.5, row_h=None):
    t = c.t
    cw = w / 7
    row_h = row_h or cw * 0.78
    if head:
        for i, s in enumerate("MTWTFSS"):
            c.text(x + cw * i + cw / 2, y, s, "semi", 6.8, t["faint"], "center")
        y += row_h * 0.9
    for r, week in enumerate(calendar.Calendar(0).monthdatescalendar(YEAR, m)):
        for i, day in enumerate(week):
            if day.month != m:
                continue
            cx = x + cw * i + cw / 2
            cy = y + r * row_h
            c.text(cx, cy, str(day.day), "reg", size, t["soft"] if i < 5 else t["muted"], "center")
            if link_days:
                c.link((cx - cw / 2, cy - row_h + 3, cx + cw / 2, cy + 3), ("day", day))


# ---------------------------------------------------------------- pages
def pg_cover(c):
    t = c.t
    c.rect((0, 0, W, H), fill=t["bg"])
    # sun motif
    c.circle(790, 300, 190, fill=t["accent"])
    for i, rr in enumerate((240, 290, 340, 390)):
        c.circle(790, 300, rr, stroke=t["line"] if i else t["faint"], w=0.8)
    c.rect((0, 520, W, H), fill=t["bg"])
    c.line(M, 520, W - M, 520, t["faint"], 0.9)
    for i in range(1, 9):
        c.line(M, 520 + i * 7.5, W - M, 520 + i * 7.5, t["line"], 0.5)
    c.text(M - 10, 500, str(YEAR), "thin", 250, t["ink"])
    c.label(M, 92, "The Planner", t["soft"], size=9)
    c.text(M, 126, "Plan less. Live more.", "ital", 26, t["soft"])
    c.label(W - M, 92, f"{t['name']} edition", t["muted"], "right", size=8)
    c.text(M, 640, "This planner belongs to", "reg", 11, t["muted"])
    c.line(M + 150, 644, M + 470, 644, t["faint"], 0.8)
    r = fitz.Rect(W - M - 190, 616, W - M, 656)
    c.rect(r, fill=t["ink"], radius=20)
    c.text(r.x0 + 95, 640.5, "OPEN PLANNER  →", "semi", 8.5, t["bg"], "center", track=1.3)
    c.link(r, "index")
    c.label(M, H - 40, "Hyperlinked  ·  Monday start  ·  Jan – Dec " + str(YEAR), t["muted"], size=7)
    c.label(W - M, H - 40, f"{len(PAGES)} pages", t["muted"], "right", size=7)


def pg_index(c):
    t = c.t
    chrome(c, "index", [("Index", None)])
    title(c, "Contents", f"Everything in your {YEAR}, one tap away.")
    # feature cards
    feats = [("Year at a Glance", "All 365 days", "year"), ("Vision & Goals", "Your big picture", "goals"),
             ("Year in Pixels", "Mood, day by day", "pixels"), ("Notes", f"{NOTE_PAGES} pages", "notes"),
             ("How to Use", "Get set up", "howto")]
    gx, gw = M, CR - M
    fw = (gw - 4 * 14) / 5
    for i, (a, b, key) in enumerate(feats):
        x = gx + i * (fw + 14)
        r = fitz.Rect(x, 150, x + fw, 240)
        card(c, r)
        c.text(x + 16, 178, f"0{i + 1}", "semi", 8, t["accent"])
        c.text(x + 16, 208, a, "med", 13, t["ink"])
        c.text(x + 16, 226, b, "reg", 9, t["muted"])
        c.link(r, key)
    c.label(M, 280, "Months")
    mw = (gw - 5 * 14) / 6
    mh = (CB - 296 - 14) / 2
    for i in range(12):
        x = gx + (i % 6) * (mw + 14)
        y = 296 + (i // 6) * (mh + 14)
        r = fitz.Rect(x, y, x + mw, y + mh)
        card(c, r)
        c.text(x + 14, y + 26, f"{i + 1:02d}", "semi", 8, t["accent"])
        c.text(x + 14, y + 52, MONTHS[i], "light", 21, t["ink"])
        mini_cal(c, x + 12, y + 84, mw - 24, i + 1, link_days=False, size=7.5, row_h=(mh - 100) / 6.3)
        c.link(r, ("month", i + 1))


def pg_howto(c):
    t = c.t
    chrome(c, "index", [("Index", "index"), ("How to Use", None)])
    title(c, "How to use", "A few tips to get the most out of your planner.")
    tips = [
        ("Import", "Open the PDF in GoodNotes, Notability, Noteshelf, Xodo or any PDF app that keeps links. "
                   "Choose “Import as new document” so every hyperlink stays live."),
        ("Navigate", "The tabs on the right jump to the Index, the Year view, any month, your Goals and Notes. "
                     "The trail at the top-left takes you back up a level."),
        ("Tap any date", "Every date on the year, month and week pages opens that day. "
                         "Week numbers on the monthly calendar open the weekly spread."),
        ("Move through time", "Use the ← → buttons at the top-right to step to the previous or next "
                              "day, week or month."),
        ("Make it yours", "Use your app’s pen or highlighter tools. Add stickers, photos and text boxes. "
                          "Duplicate any notes page as many times as you need."),
        ("Tap without writing", "In GoodNotes, links work in read-only mode (top-left pencil off). "
                                "In Notability, tap with your finger rather than the pencil."),
    ]
    cw = (CR - M - 2 * 18) / 3
    ch = (CB - 150 - 18) / 2
    for i, (a, b) in enumerate(tips):
        x = M + (i % 3) * (cw + 18)
        y = 150 + (i // 3) * (ch + 18)
        card(c, (x, y, x + cw, y + ch))
        c.circle(x + 34, y + 38, 16, fill=t["accent_soft"])
        c.text(x + 34, y + 42.5, str(i + 1), "semi", 12, t["accent"], "center")
        c.text(x + 18, y + 90, a, "med", 17, t["ink"])
        # simple word wrap
        words, line_, ly = b.split(), "", y + 116
        for wd in words:
            test = (line_ + " " + wd).strip()
            if c.width(test, "reg", 10.5) > cw - 36:
                c.text(x + 18, ly, line_, "reg", 10.5, t["soft"])
                ly += 17
                line_ = wd
            else:
                line_ = test
        c.text(x + 18, ly, line_, "reg", 10.5, t["soft"])


def pg_year(c):
    t = c.t
    chrome(c, "year", [("Index", "index"), (f"{YEAR} at a Glance", None)])
    title(c, f"{YEAR} at a glance")
    gw = (CR - M - 3 * 16) / 4
    gh = (CB - 130 - 2 * 14) / 3
    for i in range(12):
        x = M + (i % 4) * (gw + 16)
        y = 130 + (i // 4) * (gh + 14)
        card(c, (x, y, x + gw, y + gh), radius=12)
        c.text(x + 14, y + 26, MONTHS[i], "med", 12.5, t["ink"])
        c.text(x + gw - 14, y + 26, f"{i + 1:02d}", "semi", 8, t["accent"], "right")
        c.link((x, y, x + gw, y + 34), ("month", i + 1))
        mini_cal(c, x + 8, y + 50, gw - 16, i + 1, size=8.5, row_h=(gh - 62) / 6.6)


def pg_goals(c):
    t = c.t
    chrome(c, "goals", [("Index", "index"), ("Vision & Goals", None)])
    title(c, "Vision & goals", f"Who do you want to be by the end of {YEAR}?")
    lw = 270
    card(c, (M, 150, M + lw, 250), "Word of the year")
    c.line(M + 16, 228, M + lw - 16, 228, t["faint"], 0.8)
    card(c, (M, 264, M + lw, CB), "Top three goals")
    gy = 300
    gh = (CB - 300 - 10) / 3
    for i in range(3):
        y = gy + i * gh
        c.text(M + 16, y + 26, f"0{i + 1}", "light", 24, t["accent"])
        c.hlines(M + 56, M + lw - 16, y + 26, y + gh - 18, 24)
    areas = ["Health & Body", "Career & Work", "Money", "Relationships", "Growth & Learning", "Joy & Adventure"]
    x0 = M + lw + 18
    aw = (CR - x0 - 2 * 14) / 3
    ah = (CB - 150 - 14) / 2
    for i, a in enumerate(areas):
        x = x0 + (i % 3) * (aw + 14)
        y = 150 + (i // 3) * (ah + 14)
        card(c, (x, y, x + aw, y + ah), a)
        c.circle(x + aw - 22, y + 18, 4, fill=t["accent"] if i % 2 == 0 else t["sage"])
        c.hlines(x + 16, x + aw - 16, y + 56, y + ah - 14, 24)


def pg_pixels(c):
    t = c.t
    chrome(c, "year", [("Index", "index"), ("Year in Pixels", None)])
    title(c, "Year in pixels", "Colour one square a day. Watch your year take shape.")
    x0, y0 = M + 44, 168
    cw = (CR - x0) / 31
    ch = (CB - 60 - y0) / 12
    for d in range(31):
        c.text(x0 + d * cw + cw / 2, y0 - 10, str(d + 1), "med", 7, t["muted"], "center")
    for m in range(12):
        y = y0 + m * ch
        c.label(M, y + ch / 2 + 3, MON3[m])
        c.link((M - 4, y, x0 - 4, y + ch), ("month", m + 1))
        days = calendar.monthrange(YEAR, m + 1)[1]
        for d in range(days):
            r = fitz.Rect(x0 + d * cw + 1.6, y + 2, x0 + (d + 1) * cw - 1.6, y + ch - 2)
            c.rect(r, fill=t["card"], stroke=t["line"], w=0.7, radius=4)
            c.link(r, ("day", dt.date(YEAR, m + 1, d + 1)))
    ly = y0 + 12 * ch + 34
    c.label(M, ly, "Legend")
    names = ["Amazing", "Good", "Okay", "Meh", "Rough"]
    x = M + 80
    for col, n in zip(t["pixels"], names):
        c.rect((x, ly - 12, x + 18, ly + 4), fill=col, radius=4)
        x += 26 + c.text(x + 26, ly, n, "reg", 10, t["soft"]) + 26


def pg_month(c, m):
    t = c.t
    chrome(c, ("month", m), [("Index", "index"), (f"{YEAR}", "year"), (MONTHS[m - 1], None)])
    nav_arrows(c, ("month", m - 1), ("month", m + 1))
    chip(c, CR - 80, 46, "Habits & review", ("habits", m), right=True)
    sw = 214
    c.text(M, 104, f"{m:02d}", "semi", 9, t["accent"], track=1)
    c.text(M - 3, 152, MONTHS[m - 1], "light", 42 if len(MONTHS[m - 1]) < 8 else 34, t["ink"])
    c.text(M, 176, str(YEAR), "reg", 11, t["muted"])
    card(c, (M, 200, M + sw, 300), "Focus")
    c.hlines(M + 16, M + sw - 16, 250, 290, 22)
    card(c, (M, 312, M + sw, 470), "Goals")
    for i in range(5):
        y = 340 + i * 24
        c.checkbox(M + 16, y + 2)
        c.line(M + 34, y + 13, M + sw - 16, y + 13, t["line"], 0.6)
    card(c, (M, 482, M + sw, CB), "Notes")
    c.dots(M + 20, 518, M + sw - 18, CB - 14, 15)
    # grid
    gx0 = M + sw + 22
    wk_w = 30
    gx = gx0 + wk_w
    gy = 92
    cols = (CR - gx) / 7
    weeks = calendar.Calendar(0).monthdatescalendar(YEAR, m)
    for i, s in enumerate(WD):
        c.label(gx + i * cols + 10, gy + 8, s[:3], t["accent"] if i >= 5 else t["muted"])
    top = gy + 22
    rh = (CB - top) / len(weeks)
    card(c, (gx, top, CR, CB), radius=12)
    # weekend tint: Saturday column square, Sunday column follows the card's rounded corners
    c.rect((gx + 5 * cols, top + 0.8, gx + 6 * cols, CB - 0.8), fill=t["weekend"])
    c.rect((gx + 6 * cols, top + 0.8, CR - 0.8, CB - 0.8), fill=t["weekend"], radius=11)
    c.rect((gx + 6 * cols, top + 0.8, gx + 6 * cols + 14, CB - 0.8), fill=t["weekend"])
    for r, week in enumerate(weeks):
        y = top + r * rh
        wn = week_of(week[0]) if week[0] >= FIRST_MONDAY else None
        if wn:
            wr = fitz.Rect(gx0, y + 6, gx0 + wk_w - 6, y + 40)
            c.rect(wr, fill=t["accent_soft"], radius=6)
            c.text(wr.x0 + wr.width / 2, y + 20, "W", "semi", 6.5, t["accent"], "center")
            c.text(wr.x0 + wr.width / 2, y + 33, str(wn), "semi", 9, t["accent"], "center")
            c.link(wr, ("week", wn))
        for i, day in enumerate(week):
            x = gx + i * cols
            cell = fitz.Rect(x, y, x + cols, y + rh)
            inm = day.month == m
            c.text(x + 10, y + 21, str(day.day), "med" if inm else "reg", 13 if inm else 11,
                   t["ink"] if inm else t["faint"])
            if in_year(day):
                c.link(cell, ("day", day))
    for r in range(1, len(weeks)):
        c.line(gx, top + r * rh, CR, top + r * rh, t["line"], 0.7)
    for i in range(1, 7):
        c.line(gx + i * cols, top, gx + i * cols, CB, t["line"], 0.7)


def pg_habits(c, m):
    t = c.t
    chrome(c, ("month", m), [("Index", "index"), (MONTHS[m - 1], ("month", m)), ("Habits & Review", None)])
    nav_arrows(c, ("habits", m - 1), ("habits", m + 1))
    title(c, "Habits & review", f"{MONTHS[m - 1]} {YEAR}")
    days = calendar.monthrange(YEAR, m)[1]
    x0, y0 = M, 150
    card(c, (x0, y0, CR, y0 + 330))
    c.label(x0 + 16, y0 + 24, "Habit tracker")
    nx = x0 + 190
    cw = (CR - 14 - nx) / 31
    for d in range(days):
        day = dt.date(YEAR, m, d + 1)
        cx = nx + d * cw + cw / 2
        c.text(cx, y0 + 24, "MTWTFSS"[day.weekday()], "semi", 6.5,
               t["accent"] if day.weekday() >= 5 else t["faint"], "center")
        c.text(cx, y0 + 38, str(d + 1), "med", 7.5, t["soft"], "center")
        c.link((cx - cw / 2, y0 + 12, cx + cw / 2, y0 + 42), ("day", day))
    rows = 10
    rh = (330 - 58) / rows
    for r in range(rows):
        y = y0 + 50 + r * rh
        c.line(x0 + 16, y + rh - 4, nx - 14, y + rh - 4, t["line"], 0.6)
        for d in range(days):
            cx = nx + d * cw + cw / 2
            s = min(cw, rh) - 7
            c.rect((cx - s / 2, y + (rh - s) / 2, cx + s / 2, y + (rh + s) / 2),
                   stroke=t["faint"] if r % 2 == 0 else t["line"], w=0.8, radius=3)
    # review cards
    ry = y0 + 346
    rw = (CR - M - 3 * 14) / 4
    for i, s in enumerate(["Wins", "Lessons learned", "Grateful for", "Next month"]):
        x = M + i * (rw + 14)
        card(c, (x, ry, x + rw, CB), s)
        c.hlines(x + 16, x + rw - 16, ry + 54, CB - 34, 22)
    # rating
    x = M + 3 * (rw + 14) + 16
    c.label(x, CB - 14, "Rating")
    for i in range(5):
        c.circle(x + 62 + i * 18, CB - 17, 6, stroke=t["accent"], w=0.9)


def pg_week(c, w):
    t = c.t
    start = WEEKS[w - 1]
    end = start + dt.timedelta(days=6)
    m = start.month if in_year(start) else 1
    chrome(c, ("month", m), [("Index", "index"), (MONTHS[m - 1], ("month", m)), (f"Week {w}", None)])
    nav_arrows(c, ("week", w - 1), ("week", w + 1))
    rng = f"{MONTHS[start.month - 1][:3]} {start.day}, {start.year} – {MONTHS[end.month - 1][:3]} {end.day}, {end.year}" \
        if start.year != end.year else \
        f"{MONTHS[start.month - 1][:3]} {start.day} – {MONTHS[end.month - 1][:3]} {end.day}, {YEAR}"
    title(c, f"Week {w}", rng)
    gx0, gy0 = M, 146
    cw = (CR - gx0 - 3 * 12) / 4
    ch = (CB - gy0 - 12) / 2
    for i in range(8):
        x = gx0 + (i % 4) * (cw + 12)
        y = gy0 + (i // 4) * (ch + 12)
        r = fitz.Rect(x, y, x + cw, y + ch)
        if i < 7:
            day = start + dt.timedelta(days=i)
            ok = in_year(day)
            card(c, r)
            hr = fitz.Rect(x, y, x + cw, y + 44)
            c.text(x + 16, y + 32, str(day.day), "light", 24, t["ink"] if ok else t["faint"])
            nx = x + 20 + c.width(str(day.day), "light", 24)
            c.label(nx, y + 24, WD[i][:3], t["accent"] if i >= 5 else t["muted"])
            c.text(nx, y + 35, MONTHS[day.month - 1], "reg", 8, t["muted"])
            if ok:
                c.text(x + cw - 16, y + 30, "→", "reg", 10, t["faint"], "right")
                c.link(hr, ("day", day))
            c.line(x + 16, y + 48, x + cw - 16, y + 48, t["faint"], 0.7)
            c.hlines(x + 16, x + cw - 16, y + 72, y + ch - 12, 22)
        else:
            c.rect(r, fill=t["accent_soft"], radius=14)
            c.label(x + 16, y + 26, "Weekly priorities", t["accent"])
            for k in range(int((ch - 50) // 24)):
                yy = y + 44 + k * 24
                c.checkbox(x + 16, yy, color=t["accent"])
                c.line(x + 34, yy + 11, x + cw - 16, yy + 11, t["accent"], 0.4)


def pg_day(c, d):
    t = c.t
    w = week_of(d)
    m = d.month
    chrome(c, ("month", m), [("Index", "index"), (MONTHS[m - 1], ("month", m)), (f"Week {w}", ("week", w)),
                             (f"{WD[d.weekday()][:3]} {d.day}", None)])
    nav_arrows(c, ("day", d - dt.timedelta(days=1)), ("day", d + dt.timedelta(days=1)))
    doy = d.timetuple().tm_yday
    total = 366 if calendar.isleap(YEAR) else 365
    c.text(M - 2, 100, WD[d.weekday()], "light", 38, t["ink"])
    c.text(M, 122, f"{MONTHS[m - 1]} {d.day}, {YEAR}", "reg", 11, t["soft"])
    c.text(M + c.width(f"{MONTHS[m - 1]} {d.day}, {YEAR}", "reg", 11) + 12, 122,
           f"Day {doy}  ·  {total - doy} to go", "reg", 11, t["muted"])
    # progress bar of the year
    bx0, bx1 = CR - 240, CR
    c.label(bx0, 98, "Year progress")
    c.label(bx1, 98, f"{round(doy / total * 100)}%", t["accent"], "right")
    c.rect((bx0, 108, bx1, 113), fill=t["line"], radius=2.5)
    c.rect((bx0, 108, bx0 + (bx1 - bx0) * doy / total, 113), fill=t["accent"], radius=2.5)

    top = 144
    gap = 14
    c1w = 270
    c3w = 270
    c2w = CR - M - c1w - c3w - 2 * gap
    # schedule
    x = M
    card(c, (x, top, x + c1w, CB), "Schedule")
    hours = list(range(6, 23))
    sy = top + 40
    rh = (CB - 12 - sy) / len(hours)
    for i, hr in enumerate(hours):
        y = sy + i * rh
        lab = f"{(hr - 1) % 12 + 1}"
        c.text(x + 34, y + 12, lab, "med", 9.5, t["soft"], "right")
        c.text(x + 36, y + 12, "am" if hr < 12 else "pm", "reg", 6.5, t["muted"])
        c.line(x + 56, y + 2, x + c1w - 16, y + 2, t["line"], 0.7)
        c.line(x + 56, y + 2 + rh / 2, x + c1w - 16, y + 2 + rh / 2, t["line"], 0.5, dashes="[2 3] 0")
    # priorities + todo
    x = M + c1w + gap
    c.rect((x, top, x + c2w, top + 150), fill=t["accent_soft"], radius=14)
    c.label(x + 16, top + 24, "Top 3 today", t["accent"])
    for i in range(3):
        y = top + 50 + i * 32
        c.circle(x + 26, y + 6, 9, stroke=t["accent"], w=0.9)
        c.text(x + 26, y + 9.5, str(i + 1), "semi", 9, t["accent"], "center")
        c.line(x + 44, y + 15, x + c2w - 16, y + 15, t["accent"], 0.45)
    ty = top + 164
    card(c, (x, ty, x + c2w, CB), "To do")
    for k in range(int((CB - ty - 50) // 26)):
        y = ty + 40 + k * 26
        c.checkbox(x + 16, y + 4)
        c.line(x + 34, y + 15, x + c2w - 16, y + 15, t["line"], 0.6)
    # notes + trackers
    x = M + c1w + c2w + 2 * gap
    ny1 = CB - 214
    card(c, (x, top, x + c3w, ny1), "Notes")
    c.dots(x + 20, top + 44, x + c3w - 18, ny1 - 14, 15)
    ty = ny1 + 12
    card(c, (x, ty, x + c3w, CB))
    c.label(x + 16, ty + 24, "Water")
    for i in range(8):
        cx = x + 22 + i * 30
        c.rect((cx - 7, ty + 34, cx + 7, ty + 54), stroke=t["sage"], w=0.9, radius=3)
    c.label(x + 16, ty + 80, "Mood")
    for i, col in enumerate(t["pixels"]):
        c.circle(x + 26 + i * 30, ty + 96, 9, stroke=col, w=1.4)
    c.label(x + 16, ty + 136, "Grateful for")
    c.hlines(x + 16, x + c3w - 16, ty + 158, CB - 12, 22)


def pg_notes_index(c):
    t = c.t
    chrome(c, "notes", [("Index", "index"), ("Notes", None)])
    title(c, "Notes", "Tap a page to open it. Give it a title so you can find it later.")
    cw = (CR - M - 14) / 2
    rows = NOTE_PAGES // 2
    rh = (CB - 150) / rows
    for i in range(NOTE_PAGES):
        x = M + (i // rows) * (cw + 14)
        y = 150 + (i % rows) * rh
        r = fitz.Rect(x, y, x + cw, y + rh - 8)
        card(c, r, radius=10)
        c.text(x + 16, y + rh / 2 + 1, f"{i + 1:02d}", "semi", 9, t["accent"])
        c.line(x + 50, y + rh / 2 + 4, x + cw - 50, y + rh / 2 + 4, t["line"], 0.6)
        c.text(x + cw - 16, y + rh / 2 + 1, "→", "reg", 11, t["muted"], "right")
        c.link((x + cw - 50, y, x + cw, y + rh - 8), ("note", i + 1))
        c.link((x, y, x + 50, y + rh - 8), ("note", i + 1))


def pg_note(c, i):
    t = c.t
    chrome(c, "notes", [("Index", "index"), ("Notes", "notes"), (f"Page {i:02d}", None)])
    nav_arrows(c, ("note", i - 1), ("note", i + 1))
    c.text(M, 104, f"{i:02d}", "semi", 9, t["accent"], track=1)
    c.line(M + 30, 104, CR - 200, 104, t["faint"], 0.8)
    c.label(CR - 180, 104, "Date")
    c.line(CR - 140, 104, CR, 104, t["faint"], 0.8)
    r = (M, 126, CR, CB)
    card(c, r)
    style = ["dots", "lines", "grid", "dots"][(i - 1) % 4]
    if style == "dots":
        c.dots(M + 22, 148, CR - 20, CB - 16, 18)
    elif style == "lines":
        c.hlines(M + 22, CR - 22, 160, CB - 18, 26)
    else:
        step = 18
        x = M + 22
        while x <= CR - 20:
            c.line(x, 144, x, CB - 16, t["line"], 0.45)
            x += step
        y = 144
        while y <= CB - 16:
            c.line(M + 22, y, CR - 22, y, t["line"], 0.45)
            y += step


RENDER = {
    "cover": pg_cover, "index": pg_index, "howto": pg_howto, "year": pg_year, "goals": pg_goals,
    "pixels": pg_pixels, "month": lambda c, m: pg_month(c, m), "habits": lambda c, m: pg_habits(c, m),
    "week": lambda c, w: pg_week(c, w), "day": lambda c, d: pg_day(c, d),
    "notes_index": pg_notes_index, "note": lambda c, i: pg_note(c, i),
}


def build(theme_key, out_dir):
    t = THEMES[theme_key]
    doc = fitz.open()
    for _ in PAGES:
        doc.new_page(width=W, height=H)
    for pno, (kind, kw) in enumerate(PAGES):
        c = Canvas(doc[pno], t)
        RENDER[kind](c, *kw.values())
        c.finish()
    # bookmarks / outline
    toc = [[1, "Cover", P["cover"] + 1], [1, "Index", P["index"] + 1], [1, "How to Use", P["howto"] + 1],
           [1, f"{YEAR} at a Glance", P["year"] + 1], [1, "Vision & Goals", P["goals"] + 1],
           [1, "Year in Pixels", P["pixels"] + 1]]
    for m in range(1, 13):
        toc.append([1, MONTHS[m - 1], P[("month", m)] + 1])
        toc.append([2, "Habits & Review", P[("habits", m)] + 1])
        for day_n in range(1, calendar.monthrange(YEAR, m)[1] + 1):
            day = dt.date(YEAR, m, day_n)
            if day.weekday() == 0 or day == dt.date(YEAR, 1, 1):
                toc.append([2, f"Week {week_of(day)}", P[("week", week_of(day))] + 1])
            toc.append([3 if toc[-1][0] >= 2 and toc[-1][1].startswith("Week") or toc[-1][0] == 3 else 2,
                        f"{WD[day.weekday()][:3]} {MONTHS[m - 1][:3]} {day.day}", P[("day", day)] + 1])
    toc.append([1, "Notes", P["notes"] + 1])
    doc.set_toc(toc)
    doc.set_metadata({"title": f"{YEAR} Digital Planner — {t['name']}", "author": "",
                      "subject": "Hyperlinked digital planner", "creator": "build_planner.py"})
    doc.subset_fonts()
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"Planner-{YEAR}-{t['name']}.pdf")
    doc.save(path, garbage=4, deflate=True, clean=True)
    doc.close()
    return path


if __name__ == "__main__":
    keys = sys.argv[1:] or list(THEMES)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
    for k in keys:
        p = build(k, out)
        print(f"{p}  {os.path.getsize(p) / 1e6:.1f} MB  {len(PAGES)} pages")
