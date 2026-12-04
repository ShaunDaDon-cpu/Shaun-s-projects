# 2027 Digital Planner

A minimal, hyperlinked digital planner for iPad and tablets. It works in GoodNotes, Notability, Noteshelf, Xodo and any PDF reader that keeps links.

![Cover](previews/linen-01-cover.png)

## What's inside: 465 pages

| Section | Details |
|---|---|
| **Index** | Every section and month on one page, all clickable |
| **How to Use** | Six-step setup guide for buyers |
| **Year at a Glance** | 12 mini calendars; every date links to its day |
| **Vision & Goals** | Word of the year, top 3 goals, 6 life areas |
| **Year in Pixels** | 365-square mood tracker with colour legend |
| **12 Monthly Calendars** | Focus, goals and notes sidebar; tap a date for its day or a week number for its week |
| **12 Habits & Review pages** | 10-habit tracker for 31 days, plus wins, lessons, gratitude, next month and a rating |
| **53 Weekly spreads** | 7 day boxes and weekly priorities |
| **365 Daily pages** | Schedule from 6am to 10pm, top 3, to-do, notes, water, mood, gratitude and a year-progress bar |
| **16 Notes pages** | Dot, lined and grid pages, with a titled notes index |

**Navigation:** there's a tab rail on every page (Index · Year · Jan–Dec · Goals · Notes), a breadcrumb trail, and ← → buttons for the previous or next day, week, month or note. The PDF also has a full bookmark outline. There are 11,600+ links in total.

**Specs:** 1024×768 landscape (4:3 iPad ratio), Monday start, 3.8 MB, vector (stays sharp at any zoom).

## Colourways

| Linen | Midnight | Sage |
|---|---|---|
| ![](previews/linen-04-month.png) | ![](previews/midnight-04-month.png) | ![](previews/sage-04-month.png) |

More screenshots are in [`previews/`](previews/).

## Files

- `dist/Planner-2027-Linen.pdf`, `dist/Planner-2027-Midnight.pdf` and `dist/Planner-2027-Sage.pdf` are the finished planners.
- `build_planner.py` is the generator. To change the year, the colours or the layout, edit it and run:

```bash
pip install pymupdf
python build_planner.py            # all themes
python build_planner.py midnight   # one theme
```

The script uses the Inter typeface (SIL Open Font License), so you can embed it in a product you sell. It reads the fonts from `/usr/share/fonts/opentype/inter`; change `FONT_DIR` if your copy is somewhere else.

## Selling it (Etsy, Gumroad, Payhip)

- **Suggested title:** *2027 Digital Planner – Minimalist Hyperlinked iPad Planner for GoodNotes & Notability – Daily, Weekly, Monthly – Dark Mode*
- **Price range:** comparable dated hyperlinked planners usually sell for about $8–$20. A three-colourway bundle supports the higher end.
- **Listing images:** use the PNGs in `previews/`. Put them into iPad mockups for the thumbnail.
- **Before you list:** test the PDF in GoodNotes and Notability on a real iPad, and consider an undated or Sunday-start version, which buyers often ask for.
