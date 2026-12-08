# DEI Staff Portal: drawn screens (round 1, 7 Dec 2026)

**Status:** drawn, waiting for the owner's approval. Do not build any of this before approval (§5A.2 of `moses-build-standards`).

**The one thing:** the Directorate's own day-to-day office tool for leave, attendance, time out of the office, staff files and HR alerts. Payroll and the official establishment record stay in the Government HCM system.

Open `index.html` in a browser to see them all. Pictures in `png/` (390×844 and 1440×900 at 2×), pages in `html/`, shared kit in `html/kit.css`. All names, numbers and dates are made up.

## Screens and wiring

| # | File | Role | Route (planned) | One main action | Other controls → where they go |
|---|---|---|---|---|---|
| 1 | Phone-SignIn | Everyone | `/sign-in` | Sign in → role home | Show password; "Ask the HR office" text (no self-service reset) |
| 2 | Phone-Home-Staff | Staff | `/` | Apply for leave (filled round action) → 3 | Today card shows the fingerprint sign-in (read only); bell → notifications; Apply for leave → 3; Leave the office → 4; My files → `/me/files`; Details → `/leave`; See all → `/requests`; request rows → `/requests/:id`; tab bar Home · Leave · Out of office · Me |
| 3 | Phone-Leave-Apply | Staff | `/leave/new` | Send to Head of Unit → creates request, notifies Head of Unit | Back → 2; type options; date pickers; cover person picker; optional note |
| 4 | Phone-OutOfOffice | Staff | `/out/new` | Send to Head of Unit | Back → 2; kind (short permission / field duty); where, purpose, date, times |
| 5 | Phone-Approvals | Head of Unit | `/approvals` | None (a list) | Search; Waiting / Done; rows → 6; Register → unit attendance; tab bar Home · Approvals · Leave · Me |
| 6 | Phone-Approval-Record | Head of Unit | `/approvals/:id` | Recommend leave → moves to the HR office | Back → 5; ⋯ menu; Send back (asks for a note) |
| 7 | Desk-HR-Home | HR | `/` | Add staff member | Menu Home · Staff · Leave · Attendance · Reports; search `/`; tiles → filtered register/lists; attention rows → their lists; 2027 leave roster; Full report; See all 9 |
| 8a | Desk-Leave | HR | `/leave/:id` | Approve leave → request approved, staff notified, balance reduced | Department picker; chips To approve / On leave now / All this year; rows open the panel; Send back (asks for a note); 2027 leave roster; Close (Esc) |
| 8 | Desk-Staff | HR | `/staff/:id` | Add staff member | Department picker; chips Serving / On contract / Left; rows open the side panel; panel Details · Files · Leave; download each file; Add a file; ⋯; Close (Esc) |
| 9 | Desk-Attendance | HR | `/attendance` | Download monthly report (rows come from the fingerprint machine) | Today / This month; department picker; chips Everyone / Late / Not signed in; pager |

## Rules taken from the Uganda Public Service Standing Orders 2021 (shown in the drawings)

| Rule | Where it shows | Source |
|---|---|---|
| Annual leave 36 / 30 / 24 working days by scale (U2+ / U7–U3 / U8) | Leave balance; "13 of 30 days" | C-b, Table 3 |
| Leave vests 1 January; unused leave is forfeited unless carry-forward is approved; requests by 15 December | Home alert; HR attention row | C-b 7, 12, 16, 17 |
| Head of Unit recommends; approval by the Responsible Officer, delegated at DEI to the HR office | Steps on screens 6 and 8a | C-b 12–13; DEI practice per IT officer |
| Leave roster for next year by 31 December | HR attention row | C-b 10 |
| Sick leave: medical report after 2 working days; up to 90 days in 12 months | Sick option hint | C-e 2–3 |
| Special leave up to 10 days a year | Special option hint | C-f 4 |
| Maternity 60 working days; paternity 7 | Maternity option hint | C-g 1, C-h 1 |
| Office hours 8:00–12:45 and 14:00–17:00, Mon–Fri; attendance may be monitored by biometrics or registers | "Office hours 8:00 to 17:00"; late after 8:00 | F-b 1, 5 |

## Decisions taken in this round (each can be changed)

- **Colour:** primary navy `#0E0872` traced from the title text in the dei.go.ug banner; Uganda flag stripe under the top bar. No logo files supplied yet: marks were cut from the website banner (low resolution).
- **Font:** Atkinson Hyperlegible Next, chosen for staff who are not technical (made for readability; tells 0 from O). The brand names no font.
- **Name:** "Staff Portal" is a working name.
- **Approval chain:** staff applies → Head of Unit recommends → HR office (Finance and Administration) approves. The Head of Unit step can be switched off in settings.
- **Payslips and pay are left out**: they belong in HCM.

## Answers from DEI (via the IT officer, 7 Dec 2026)

- **Staff:** about 57 to 60, including drivers and office attendants. The drawings use 58.
- **Departments (five):** Ethics; Religious Affairs; Finance and Administration; Communication; Pornography Control Committee.
- **Access:** the system must work over the internet, so staff can use it outside the office.
- **Approvals:** the HR office, under Finance and Administration, manages staff and approves leave.
- **Attendance:** staff sign in with fingerprints. The register is filled from the fingerprint machine, not from the app.

## Decisions taken after those answers

- **No sign-in button in the app.** Attendance comes only from the fingerprint machine; the app shows it. Everything else (leave, permissions, approvals, files) works from anywhere. Field duty and permissions come from approved requests, so the register shows "On field duty", not "absent".
- **Missed scan:** a staff member who forgot to scan asks for a correction; their Head of Unit confirms it. Planned, not yet drawn.
- **Internet access raises the security bar:** HTTPS only; sign-in lockout after repeated failures; a second step (a code) for HR, Heads of Unit and administrators; sessions that end after inactivity; every action in an audit trail; national ID copies visible only to HR managers; daily backups with a tested restore. Data Protection and Privacy Act 2019 applies.

## Decisions taken on 8 Dec 2026 (two-step sign-in, appraisals, recruitment, server package)

These screens were built in the approved style without separate drawings first, because the owner asked for them to be built directly. Screenshots are the review; any change asked for will be made.

- **Two-step sign-in is for HR, the Permanent Secretary and administrators**: the accounts that can open every staff record and file. Heads of Unit see only their own team's requests, so they sign in with a password, like other staff (this narrows the earlier note above). It can be extended to Heads of Unit with a one-line change (`src/lib/auth/twostep.ts`).
- **Codes come from a free authenticator app** (Google or Microsoft Authenticator), not SMS: no cost per message and no phone-network dependency. Eight one-time recovery codes are shown once at set-up. Five wrong codes end the sign-in. Another HR officer resets a lost phone (Staff, open the person); the administrator can also do it on the server.
- **Appraisals follow the financial year (1 July to 30 June)**. Steps: the staff member writes 1 to 8 targets, the appraiser agrees them (or sends them back), the staff member scores themselves at year end, the appraiser scores and comments, and the HR office files it. The appraiser is the person's Head of Unit; for those with none (department heads) it is the Permanent Secretary.
- **Scores are 1 to 5** (Outstanding, Very good, Good, Fair, Poor) and the overall score is the average of the appraiser's scores. This is a placeholder until question 8 is answered.
- **Recruitment tracks the office's own steps**: vacancy, applicants (with CV), shortlist, interview score out of 100, appointed, not taken or withdrew. An appointed applicant becomes a staff record in one step ("Add as staff member"), with their details filled in. Applicant details and CVs are for the HR office and the Permanent Secretary only.
- **Server package**: Docker on DEI's own server (database, portal, and Caddy for HTTPS), installed with one script, with nightly backups of the database and files (`docs/DEPLOY.md`).

## Open questions

1. The website also lists the Office of the Permanent Secretary, a Legal Department and Audit. Are those staff placed inside the five departments, or kept as separate units? (blocks: department list)
2. Who heads each department and unit? (blocks: who approves)
3. The fingerprint machine: make and model (for example ZKTeco), and whether it is on the office network. This decides whether sign-ins arrive automatically or HR uploads the machine's file each day. (blocks: attendance import)
4. Hosting: will it run on DEI's own server published to the internet (needs a fixed address, a web address such as staff.dei.go.ug, and the server kept up to date), or in the Government data centre (NITA-U)? (blocks: deployment plan)
5. Should the Head of Unit still recommend leave before HR approves? (default: yes, as the Standing Orders describe)
6. High-resolution logo files from the IT officer.
7. The rest of the original brief (it was cut off after "E. Leave Management").
8. Which appraisal form and rating scale does DEI use (the Public Service performance appraisal form, or its own)? The words and scale are settings away from matching it. (blocks: appraisal scores)
9. Does DEI recruit some posts itself (contract staff, drivers), or are all through the Public Service Commission? Recruitment works for both; this decides how HR will use it. (default: track both)
10. The web address for the portal (for example staff.dei.go.ug) and who manages DEI's DNS. (blocks: going live)
