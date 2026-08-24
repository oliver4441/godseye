"""
KEDIS — System Documentation Generator
Generates a professionally formatted .docx Word document.
"""
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_ORIENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml
import os

doc = Document()

# ── Page setup ─────────────────────────────────────────────
for section in doc.sections:
    section.top_margin = Cm(2.54)
    section.bottom_margin = Cm(2.54)
    section.left_margin = Cm(2.54)
    section.right_margin = Cm(2.54)

style = doc.styles['Normal']
font = style.font
font.name = 'Calibri'
font.size = Pt(11)
style.paragraph_format.space_after = Pt(6)
style.paragraph_format.line_spacing = 1.15

# ── Color palette ──────────────────────────────────────────
DARK_NAVY = RGBColor(0x0B, 0x12, 0x20)
MID_BLUE = RGBColor(0x0F, 0x17, 0x2A)
PRIMARY_BLUE = RGBColor(0x3B, 0x82, 0xF6)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_GRAY = RGBColor(0xCB, 0xD5, 0xE1)
MUTED = RGBColor(0x64, 0x74, 0x8B)
GREEN = RGBColor(0x22, 0xC5, 0x5E)
AMBER = RGBColor(0xF5, 0x9E, 0x0B)
RED = RGBColor(0xEF, 0x44, 0x44)
BLACK = RGBColor(0x00, 0x00, 0x00)


def set_cell_shading(cell, color_hex):
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)


def add_table_row(table, cells, bold=False, header=False):
    row = table.add_row()
    for i, text in enumerate(cells):
        cell = row.cells[i]
        p = cell.paragraphs[0]
        run = p.add_run(text)
        run.font.size = Pt(9.5)
        run.font.name = 'Calibri'
        if bold or header:
            run.bold = True
        if header:
            run.font.color.rgb = WHITE
            set_cell_shading(cell, '0B1220')
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
    return row


def add_header_row(table, cells):
    return add_table_row(table, cells, bold=True, header=True)


def add_styled_table(doc_obj, headers, rows, col_widths=None):
    table = doc_obj.add_table(rows=0, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    add_header_row(table, headers)
    for row_data in rows:
        add_table_row(table, row_data)
    if col_widths:
        for row in table.rows:
            for i, w in enumerate(col_widths):
                row.cells[i].width = Inches(w)
    return table


def h1(text):
    p = doc.add_heading(text, level=1)
    for run in p.runs:
        run.font.color.rgb = DARK_NAVY


def h2(text):
    p = doc.add_heading(text, level=2)
    for run in p.runs:
        run.font.color.rgb = MID_BLUE


def h3(text):
    p = doc.add_heading(text, level=3)
    for run in p.runs:
        run.font.color.rgb = RGBColor(0x1E, 0x40, 0x73)


def para(text, bold=False, italic=False, size=11):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.name = 'Calibri'
    run.bold = bold
    run.italic = italic
    return p


def bullet(text, level=0):
    p = doc.add_paragraph(text, style='List Bullet')
    p.paragraph_format.left_indent = Cm(1.27 + level * 0.63)
    return p


def info_box(text):
    """Adds a shaded info paragraph."""
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(10)
    run.font.name = 'Calibri'
    run.italic = True
    run.font.color.rgb = RGBColor(0x1E, 0x40, 0x73)
    p.paragraph_format.left_indent = Cm(0.5)
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="E8F0FE"/>')
    p._element.get_or_add_pPr().append(shading)
    return p


# ═══════════════════════════════════════════════════════════
# TITLE PAGE
# ═══════════════════════════════════════════════════════════

doc.add_paragraph()
doc.add_paragraph()
doc.add_paragraph()

title_p = doc.add_paragraph()
title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title_p.add_run('KEDIS')
run.font.size = Pt(48)
run.bold = True
run.font.color.rgb = DARK_NAVY

subtitle_p = doc.add_paragraph()
subtitle_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = subtitle_p.add_run('Kericho Education Data & Information System')
run.font.size = Pt(20)
run.font.color.rgb = PRIMARY_BLUE

doc.add_paragraph()

tagline_p = doc.add_paragraph()
tagline_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = tagline_p.add_run('System Documentation')
run.font.size = Pt(16)
run.font.color.rgb = MUTED

doc.add_paragraph()
doc.add_paragraph()

# Metadata table on title page
meta_table = doc.add_table(rows=6, cols=2)
meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
meta_data = [
    ('Document Version', '1.0'),
    ('Date', 'July 2026'),
    ('Project Code', 'KEDIS / God\'s Eye'),
    ('Client', 'Kericho County Government — Ministry of Education'),
    ('Classification', 'Internal — Government Use'),
    ('Last Updated', '30 July 2026'),
]
for i, (key, val) in enumerate(meta_data):
    cell_k = meta_table.cell(i, 0)
    cell_v = meta_table.cell(i, 1)
    run_k = cell_k.paragraphs[0].add_run(key)
    run_k.bold = True
    run_k.font.size = Pt(10)
    run_k.font.name = 'Calibri'
    run_v = cell_v.paragraphs[0].add_run(val)
    run_v.font.size = Pt(10)
    run_v.font.name = 'Calibri'

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# TABLE OF CONTENTS placeholder
# ═══════════════════════════════════════════════════════════

h1('Table of Contents')
para('(Update field after generating: Right-click → Update Field or Ctrl+A then F9)', italic=True, size=10)

# Insert TOC field
p_toc = doc.add_paragraph()
run_toc = p_toc.add_run()
fld_char_begin = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="begin"/>')
run_toc._element.append(fld_char_begin)
run_toc2 = p_toc.add_run()
instr = parse_xml(f'<w:instrText {nsdecls("w")} xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText>')
run_toc2._element.append(instr)
run_toc3 = p_toc.add_run()
fld_char_separate = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="separate"/>')
run_toc3._element.append(fld_char_separate)
run_toc4 = p_toc.add_run('[Table of Contents — update in Word]')
fld_char_end = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="end"/>')
run_toc4._element.append(fld_char_end)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 1. EXECUTIVE SUMMARY / INTRODUCTION
# ═══════════════════════════════════════════════════════════

h1('1. Executive Summary & Introduction')

h2('1.1 Purpose')
para(
    'This document provides the complete system documentation for the Kericho Education Data & Information System '
    '(KEDIS) — codenamed "God\'s Eye". It describes the system architecture, component design, data model, '
    'security model, deployment configuration, and operational workflows for all stakeholders involved in '
    'the development, maintenance, and use of the system.'
)

h2('1.2 System Overview')
para(
    'KEDIS is a GIS-powered school monitoring and intelligence dashboard built for the Kericho County Government, '
    'Ministry of Education in Kenya. The system provides a centralized platform for tracking school performance, '
    'infrastructure conditions, field inspections, and education analytics across the county\'s six constituencies: '
    'Ainamoi, Soin/Sigowet, Bureti, Belgut, Kipkelion West, and Kipkelion East.'
)
para(
    'The platform serves two primary user roles: Management/Administrators who monitor school performance via '
    'a command-center dashboard, and Field Agents who conduct on-site assessments and submit real-time reports. '
    'KEDIS provides interactive mapping via Leaflet, real-time analytics via Chart.js, and secure authentication '
    'via JWT-based httpOnly cookies.'
)

h2('1.3 Scope')
para('This document covers the following aspects of the KEDIS system:')
bullet('System architecture and design decisions')
bullet('Frontend component hierarchy and routing')
bullet('Backend API specification and data flow')
bullet('Database schema and data model')
bullet('Authentication and security architecture')
bullet('Deployment and hosting configuration')
bullet('PWA and offline capabilities')
bullet('Integration with external services (IPFS, mapping tiles)')

h2('1.4 Document Conventions')
add_styled_table(doc,
    ['Convention', 'Description'],
    [
        ('Bold text', 'Emphasized terms or key concepts'),
        ('Monospace', 'Code, file paths, API endpoints, commands'),
        ('[Note]', 'Additional context, caveats, or reminders'),
        ('→', 'Menu navigation or flow direction'),
    ],
    col_widths=[2.5, 4.5]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 2. SYSTEM ARCHITECTURE OVERVIEW
# ═══════════════════════════════════════════════════════════

h1('2. System Architecture Overview')

h2('2.1 High-Level Architecture')
para(
    'KEDIS follows a modern JAMstack-inspired architecture: a static React SPA frontend served from Vercel\'s '
    'edge network communicates with Vercel serverless functions (Node.js ESM) that connect to a Neon PostgreSQL '
    'serverless database. External services include Pinata IPFS for photo storage and CartoDB for map tile layers.'
)

add_styled_table(doc,
    ['Layer', 'Technology', 'Role'],
    [
        ('Presentation', 'React 18 (CDN) + Babel Standalone', 'Browser-rendered SPA with JSX transpilation'),
        ('Styling', 'Tailwind CSS 3 + Custom CSS', 'Utility-first styling with glassmorphism, dark theme'),
        ('Mapping', 'Leaflet 1.9.4 (CDN)', 'Interactive satellite map with constituency boundaries'),
        ('Charts', 'Chart.js 4.4.9 (CDN)', 'Doughnut, bar, and histogram visualizations'),
        ('API Layer', 'Vercel Serverless Functions (Node ESM)', 'RESTful endpoints for data operations'),
        ('Database', 'Neon PostgreSQL (Serverless)', 'Relational data store with HTTP-driven SQL client'),
        ('Auth', 'JWT (jsonwebtoken) + bcryptjs', 'httpOnly cookie-based session management'),
        ('File Storage', 'Pinata IPFS', 'Decentralized photo storage and retrieval'),
        ('Hosting', 'Vercel Edge Network', 'Static file serving + serverless execution'),
    ],
    col_widths=[2.0, 3.0, 4.0]
)

h2('2.2 Technology Stack Rationale')
para(
    'The architecture deliberately avoids build-step tooling (webpack, Vite) by using React 18 via CDN with '
    'Babel Standalone for in-browser JSX compilation. This decision was made to minimize infrastructure '
    'complexity and enable rapid deployment with zero build configuration. The trade-off is larger client-side '
    'payloads, mitigated by the PWA service worker for caching.'
)

h2('2.3 Architecture Diagram (Textual)')
info_box(
    'CLIENT (Browser) → Vercel Edge → Static Assets (HTML/CSS/JS)\n'
    '                  → /api/* (Serverless Functions) → Neon PostgreSQL\n'
    '                  → /api/upload (Serverless) → Pinata IPFS\n'
    '                  → Leaflet CDN → CartoDB Dark Matter Tiles'
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 3. STAKEHOLDERS & USER ROLES
# ═══════════════════════════════════════════════════════════

h1('3. Stakeholders & User Roles')

h2('3.1 Role Definitions')
add_styled_table(doc,
    ['Role', 'Access Level', 'Primary Pages', 'Responsibilities'],
    [
        ('Management / Administrator', 'Full access', 'dashboard.html, school.html, analytics',
         'Monitor school performance, review field assessments, generate reports, manage data'),
        ('Field Agent', 'Assessment + view', 'field-dashboard.html, school.html',
         'Conduct on-site inspections, submit facility assessments, upload photos'),
        ('System Administrator', 'Full + DB access', 'All pages + Vercel dashboard',
         'Deploy updates, manage users, configure environment, monitor DB health'),
    ],
    col_widths=[2.0, 1.5, 2.0, 3.5]
)

h2('3.2 Default Accounts')
para('The system seeds two default accounts (created via /api/auth/setup):')
bullet('Administrator: admin@gov.ke (password via DEFAULT_ADMIN_PASS env var) (role: management)')
bullet('Field Agent: agent@gov.ke (password via DEFAULT_AGENT_PASS env var) (role: field-agent)')

h2('3.3 Stakeholder Map')
add_styled_table(doc,
    ['Stakeholder', 'Interest', 'System Interaction'],
    [
        ('County Education Minister', 'Strategic oversight', 'Dashboard viewing, report consumption'),
        ('Education Officers', 'Operational management', 'Dashboard monitoring, data analysis'),
        ('Field Inspectors', 'Data collection', 'Assessment submission, photo upload'),
        ('IT / DevOps', 'System maintenance', 'Deployment, monitoring, configuration'),
        ('School Administrators', 'School representation', 'Indirect — data subjects'),
    ],
    col_widths=[2.5, 2.5, 3.0]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 4. FUNCTIONAL REQUIREMENTS
# ═══════════════════════════════════════════════════════════

h1('4. Functional Requirements')

h2('4.1 Core Features')
add_styled_table(doc,
    ['ID', 'Feature', 'Description', 'Priority'],
    [
        ('FR-01', 'Interactive Map Dashboard', 'Satellite map with constituency boundaries, zoom-to-constituency, color-coded school markers', 'High'),
        ('FR-02', 'School Directory', 'Searchable, filterable list of all schools with health status indicators', 'High'),
        ('FR-03', 'School Digital Twin', 'Deep-dive school profile with hero, facility grid, AI analysis, timeline', 'High'),
        ('FR-04', 'Field Assessment', 'Form-based facility assessment submission with photo uploads', 'High'),
        ('FR-05', 'Analytics View', 'Chart.js visualizations: health distribution, constituency breakdown, score histogram', 'High'),
        ('FR-06', 'Authentication', 'Role-based login with JWT httpOnly cookies, session management', 'High'),
        ('FR-07', 'Command Center', 'Priority-scored school list for intervention targeting', 'Medium'),
        ('FR-08', 'HR View', 'Staff deployment and training module (placeholder)', 'Low'),
        ('FR-09', 'School Search', 'Free-text search across school names and constituencies', 'Medium'),
        ('FR-10', 'Photo Management', 'Base64 upload to Pinata IPFS, display in school twin walkthrough', 'Medium'),
    ],
    col_widths=[0.8, 2.0, 4.2, 1.0]
)

h2('4.2 User Stories')
para('Management user story:', bold=True)
bullet('"As a County Education Officer, I want to see all schools on a map so I can quickly identify under-performing facilities."')
bullet('"As a Ministry Administrator, I want to view detailed school profiles including facility conditions so I can prioritize interventions."')

para('Field agent user story:', bold=True)
bullet('"As a Field Inspector, I want to submit facility assessments with photos so that headquarters has up-to-date condition data."')
bullet('"As a Field Agent, I want to see a map of schools in my area so I can plan my inspection routes."')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 5. NON-FUNCTIONAL REQUIREMENTS
# ═══════════════════════════════════════════════════════════

h1('5. Non-Functional Requirements')

add_styled_table(doc,
    ['ID', 'Requirement', 'Category', 'Target'],
    [
        ('NFR-01', 'Page load under 3s on broadband', 'Performance', '< 3s initial load'),
        ('NFR-02', 'API response under 500ms (cold start)', 'Performance', '< 500ms p95'),
        ('NFR-03', 'Support concurrent management + field users', 'Scalability', '> 50 concurrent users'),
        ('NFR-04', '8-hour authenticated session', 'Security', '8h JWT expiry'),
        ('NFR-05', 'Password hashing with bcrypt', 'Security', 'bcryptjs'),
        ('NFR-06', 'httpOnly cookies for API auth', 'Security', 'SameSite=Lax, HttpOnly'),
        ('NFR-07', 'Offline-capable via service worker', 'Resilience', 'Cache-first for static assets'),
        ('NFR-08', '60-second API caching', 'Performance', 'Cache-Control: public, max-age=60'),
        ('NFR-09', 'Dark-themed accessible UI', 'Usability', 'WCAG AA contrast minimums'),
        ('NFR-10', 'Mobile-responsive dashboard', 'Usability', 'Responsive layout, slide-out panels'),
    ],
    col_widths=[0.8, 4.0, 1.5, 1.7]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 6. FRONTEND ARCHITECTURE
# ═══════════════════════════════════════════════════════════

h1('6. Frontend Architecture')

h2('6.1 Page Structure')
para('The system consists of six HTML pages, each serving a distinct purpose:')
add_styled_table(doc,
    ['Page', 'Framework', 'Auth Required', 'Purpose'],
    [
        ('index.html', 'Static HTML + CSS', 'No', 'Landing/marketing page with hero, stats, capabilities, portal links'),
        ('login.html', 'Static HTML + CSS', 'No', 'Role-based authentication page with animated background'),
        ('dashboard.html', 'React 18 SPA', 'management', 'Management dashboard with map, directory, analytics, HR'),
        ('school.html', 'React 18 SPA', 'No', 'School digital twin detail page (viewable publicly)'),
        ('field-dashboard.html', 'Vanilla JS', 'field-agent', 'Field agent portal with assessment forms and map view'),
        ('privacy.html / terms.html', 'Static HTML', 'No', 'Legal and privacy information'),
    ],
    col_widths=[2.0, 1.5, 1.3, 4.2]
)

h2('6.2 Component Architecture (dashboard.html)')
para('The management dashboard is a React 18 SPA with the following component tree:')
bullet('App.js — Root component, manages active view state')
bullet('Sidebar.js — Navigation: Spatial View, Directory, Analytics, HR')
bullet('Topbar.js — Header with search, KPI stats, user info')
bullet('MapArea.js — Leaflet map with constituency bounds and school markers')
bullet('SchoolList.js — Filterable school directory sidebar panel')
bullet('RightDrawer.js — Slide-out school detail panel')
bullet('AnalyticsView.js — Chart.js visualizations (doughnut, bar, histogram)')
bullet('HRView.js — Placeholder HR module')
bullet('KPIWidgets.js — Bottom KPI bar with aggregate statistics')
bullet('CommandCenter.js — Priority-scored intervention list')

h2('6.3 Component Architecture (school.html)')
bullet('SchoolApp.js — Root component, loads school by ?id= parameter')
bullet('SchoolTopbar.js — Top navigation bar')
bullet('SchoolHero.js — Cover photo, status badges, key stats')
bullet('SchoolInfrastructure.js — Facility condition grid (classrooms, washrooms, sports fields)')
bullet('SchoolAIAnalysis.js — AI-generated intelligence summary with strengths/vulnerabilities')
bullet('SchoolWalkthrough.js — Photo gallery with verification badges')
bullet('SchoolTimeline.js — Chronological event history')

h2('6.4 Component Loading Order')
info_box(
    'Components are loaded as global scripts (no import/export) via <script type="text/babel"> tags.\n'
    'The loading order is critical: dependencies must load before dependents.\n'
    'Order: Sidebar.js → Topbar.js → MapArea.js → SchoolList.js → RightDrawer.js →\n'
    '       KPIWidgets.js → AnalyticsView.js → HRView.js → CommandCenter.js → app.js'
)

h2('6.5 State Management')
para('State is managed through React\'s built-in useState and useEffect hooks, with no external state library. Key state patterns include:')
bullet('Active view selection (Spatial | Directory | Analytics | HR)')
bullet('Selected constituency filter (syncs map + list)')
bullet('Selected school (drives RightDrawer content)')
bullet('Schools data array (fetched from GET /api/schools)')
bullet('Search query text filtering')

h2('6.6 Styling Approach')
para('The UI uses Tailwind CSS 3 compiled via PostCSS into dist/style.css, augmented with custom CSS for:')
bullet('Glassmorphism panels (backdrop-blur, semi-transparent backgrounds)')
bullet('Aurora/animated gradient backgrounds')
bullet('Clay card designs with depth and shadows')
bullet('Dark theme with blue-gray color palette')
bullet('Micro-interactions and hover states')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 7. BACKEND / API DESIGN
# ═══════════════════════════════════════════════════════════

h1('7. Backend / API Design')

h2('7.1 API Endpoints')
add_styled_table(doc,
    ['Method', 'Endpoint', 'Auth', 'Description'],
    [
        ('GET', '/api/schools', 'No', 'Full dashboard payload: constituencies with bounds + all schools from school_overview view. 60s cache header.'),
        ('POST', '/api/schools', 'No', 'Create a new school. Validates constituency FK. Optionally inserts capacity. Returns created school.'),
        ('POST', '/api/assessment', 'No', 'Submit field assessment. Upserts facilities, capacity, contact, photos. Auto-calculates health/score. Logs to inspection_log.'),
        ('POST', '/api/upload', 'No', 'Upload base64 image to Pinata IPFS. Returns IPFS gateway URL.'),
        ('GET', '/api/auth/login', 'No', 'Authenticates user via bcrypt. Sets httpOnly JWT cookie (8h). Returns user info.'),
        ('POST', '/api/auth/login', 'No', 'Authenticates user via bcrypt. Sets httpOnly JWT cookie (8h). Returns user info.'),
        ('GET', '/api/auth/me', 'Cookie', 'Verifies JWT cookie. Returns user info or 401.'),
        ('POST', '/api/auth/logout', 'No', 'Clears auth cookie (Max-Age=0).'),
        ('GET', '/api/auth/setup', 'No', 'Idempotent: creates users table + seeds admin/agent accounts.'),
    ],
    col_widths=[1.0, 2.0, 1.0, 5.0]
)

h2('7.2 API Response Formats')

h3('GET /api/schools — Response')
info_box(
    '{\n'
    '  "nationalBenchmarkRatio": 25,\n'
    '  "constituencies": [\n'
    '    { "id": "ainamoi", "name": "Ainamoi", "county": "Kericho",\n'
    '      "center": [-0.3689, 35.2863],\n'
    '      "bounds": [[-0.42, 35.22], [-0.32, 35.35]],\n'
    '      "schools": [1, 2] }\n'
    '  ],\n'
    '  "schools": [\n'
    '    { "id": 1, "name": "Kericho Early Ed Center", "phase": "ECDE",\n'
    '      "constituency": "ainamoi", "lat": -0.3689, "lng": 35.2863,\n'
    '      "health": "critical", "score": 45,\n'
    '      "address": "Kericho Town, Ainamoi Ward",\n'
    '      "contact": "Mr. Kiprono - 0722 123 456",\n'
    '      "facilities": {\n'
    '        "classrooms": { "rating": "critical", "notes": "Cracked walls..." },\n'
    '        "washrooms": { "rating": "critical", "notes": "..." },\n'
    '        "sportsFields": { "rating": "fair", "notes": "..." }\n'
    '      },\n'
    '      "capacity": { "students": 128, "teachers": 4, "ratio": "32:1" }\n'
    '    }\n'
    '  ]\n'
    '}'
)

h3('POST /api/assessment — Request Body')
info_box(
    '{\n'
    '  "schoolId": 1,\n'
    '  "facilities": {\n'
    '    "classrooms": { "rating": "good", "notes": "Well maintained" },\n'
    '    "washrooms": { "rating": "warning", "notes": "Needs repair" },\n'
    '    "sportsFields": { "rating": "good", "notes": "Level field" }\n'
    '  },\n'
    '  "capacity": { "students": 128, "teachers": 4 },\n'
    '  "contact": "Mr. Kiprono - 0722 123 456",\n'
    '  "address": "Kericho Town, Ainamoi Ward",\n'
    '  "photos": ["https://gateway.pinata.cloud/ipfs/abc..."]\n'
    '}'
)

h2('7.3 Health Score Calculation')
para('The system auto-calculates school health and score from facility ratings:')
bullet('Rating-to-score mapping: good = 90, warning = 55, critical = 25')
bullet('Overall score = average of all facility rating scores (rounded)')
bullet('Health = "good" if ALL facilities rated "good"; "critical" if ANY facility rated "critical"; otherwise "warning"')

h2('7.4 Authentication Flow')
para('KEDIS uses a hybrid auth model:')
bullet('Step 1: User submits email/password via POST /api/auth/login')
bullet('Step 2: Server verifies bcrypt hash, creates JWT with 8h expiry')
bullet('Step 3: httpOnly cookie (kedis_token) set with SameSite=Lax, Path=/, optional Secure flag in production')
bullet('Step 4: Frontend stores user info in sessionStorage for sync access')
bullet('Step 5: Protected pages call requireAuth() — reads sessionStorage first, falls back to verifySession() (GET /api/auth/me)')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 8. DATABASE DESIGN
# ═══════════════════════════════════════════════════════════

h1('8. Database Design')

h2('8.1 Entity-Relationship Model')
para('The database uses a Neon PostgreSQL serverless instance with 6 tables and 1 view:')

add_styled_table(doc,
    ['Table', 'Type', 'Key Relationships', 'Row Count (Seed)'],
    [
        ('constituencies', 'Reference data', 'PK referenced by schools.constituency_id', '6 rows'),
        ('schools', 'Core entity', 'FK → constituencies, PK for facilities/capacity', '1,608 rows'),
        ('facilities', 'Detail', 'FK → schools.id, type: classrooms/washrooms/sportsFields', '4,824 rows (3 per school)'),
        ('capacity', 'Detail', 'FK → schools.id, 1:1 with schools', '1,608 rows'),
        ('users', 'Auth', 'Standalone table for credentials', '2 rows'),
        ('inspection_log', 'Audit', 'FK → schools.id, JSONB payload storage', 'Dynamic'),
        ('school_overview', 'View', 'JOIN schools + constituencies + facilities + capacity', 'Materialized view'),
    ],
    col_widths=[2.0, 1.5, 3.0, 1.5]
)

h2('8.2 Table Definitions')

h3('constituencies')
para('Stores Kericho County\'s six constituencies with geospatial bounding box data.')
bullet('id (TEXT PK) — slug identifier: ainamoi, soin, bureti, belgut, kipkelion_west, kipkelion_east')
bullet('name (TEXT) — display name, e.g. "Soin/Sigowet"')
bullet('county (TEXT, default "Kericho")')
bullet('center_lat, center_lng (DOUBLE PRECISION) — centroid coordinates')
bullet('bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng — bounding box corners')

h3('schools')
para('Core entity representing each educational institution.')
bullet('id (SERIAL PK) — auto-incrementing identifier')
bullet('name (TEXT) — school name')
bullet('phase (TEXT, default "ECDE") — ECDE, Primary, Secondary, Adult Education, Polytechnic, College, Non-Formal')
bullet('constituency_id (TEXT FK → constituencies.id)')
bullet('lat, lng (DOUBLE PRECISION) — geographic coordinates')
bullet('health (TEXT, default "warning") — good, warning, or critical')
bullet('score (INTEGER, default 50) — 0-100 composite score')
bullet('address, contact (TEXT, nullable)')
bullet('photos (TEXT, default "") — comma-separated IPFS URLs')

h3('facilities')
para('Stores per-school facility condition assessments (3 rows per school).')
bullet('id (SERIAL PK)')
bullet('school_id (INTEGER FK → schools.id)')
bullet('type (TEXT, CHECK: classrooms, washrooms, sportsFields)')
bullet('rating (TEXT, CHECK: good, warning, critical, fair)')
bullet('notes (TEXT, nullable) — inspector comments')

h3('capacity')
para('One-to-one record of student and teacher counts per school.')
bullet('id (SERIAL PK)')
bullet('school_id (INTEGER FK → schools.id)')
bullet('students (INTEGER, default 0)')
bullet('teachers (INTEGER, default 0)')

h3('users')
para('Authentication credentials for system access.')
bullet('id (SERIAL PK)')
bullet('email (TEXT UNIQUE) — login identifier')
bullet('password_hash (TEXT) — bcrypt hash')
bullet('role (TEXT, CHECK: management, field-agent)')
bullet('display_name (TEXT)')
bullet('created_at (TIMESTAMPTZ, default NOW())')
bullet('last_login (TIMESTAMPTZ, nullable)')

h3('inspection_log')
para('Audit trail for all field assessment submissions.')
bullet('id (SERIAL PK)')
bullet('school_id (INTEGER FK → schools.id)')
bullet('submitted_by (TEXT, default "Field Agent")')
bullet('submitted_at (TIMESTAMPTZ, default NOW())')
bullet('data (JSONB) — full assessment payload')

h2('8.3 school_overview View')
para(
    'The school_overview view is a pre-joined aggregation that simplifies querying. It joins schools → constituencies, '
    'LEFT JOINs capacity and all three facility types, and constructs a JSONB facilities object:'
)
info_box(
    'SELECT s.*, c.name AS constituency_name,\n'
    '  COALESCE(cap.students, 0) AS students,\n'
    '  COALESCE(cap.teachers, 0) AS teachers,\n'
    '  ROUND(cap.students / cap.teachers) AS student_teacher_ratio,\n'
    '  jsonb_build_object(\'classrooms\', ..., \'washrooms\', ..., \'sportsFields\', ...) AS facilities\n'
    'FROM schools s\n'
    'JOIN constituencies c ON c.id = s.constituency_id\n'
    'LEFT JOIN capacity cap ON cap.school_id = s.id\n'
    'LEFT JOIN facilities ... ON ...'
)

h2('8.4 Seed Data')
para('The system ships with 1,608 real Kericho schools (base: Kenya MOE census 2010 names + GPS coords, plus genuinely-new schools merged from newer sources — MOE 2016 and OpenStreetMap 2026) across all six constituencies:')
bullet('Base census schools (IDs 1-1,594) generated by db/generate_real_seed.js')
bullet('Merged newer-source schools (IDs 1,595-1,608) from db/kericho_new_schools.json')
bullet('Facility and capacity records created for each school')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 9. INTEGRATION & EXTERNAL SERVICES
# ═══════════════════════════════════════════════════════════

h1('9. Integration & External Services')

h2('9.1 Pinata IPFS — Photo Storage')
para(
    'School photos and field inspection images are uploaded to Pinata\'s IPFS pinning service via a serverless '
    'function proxy. The frontend sends base64-encoded image data to POST /api/upload, which forwards it to '
    'Pinata\'s pinFileToIPFS API. The returned IPFS hash is stored in the schools.photos field and rendered '
    'via Pinata\'s public gateway.'
)
add_styled_table(doc,
    ['Property', 'Value'],
    [
        ('Service', 'Pinata IPFS'),
        ('Endpoint', 'POST https://api.pinata.cloud/pinning/pinFileToIPFS'),
        ('Storage Model', 'Content-addressed (IPFS hash)'),
        ('Retrieval', 'https://gateway.pinata.cloud/ipfs/<hash>'),
        ('Auth', 'API Key + Secret (hardcoded in upload.js)'),
    ],
    col_widths=[2.0, 5.0]
)

h2('9.2 Leaflet & CartoDB — Mapping')
para(
    'Interactive mapping is powered by Leaflet 1.9.4 with CartoDB Dark Matter tiles (no API key required). '
    'Constituency boundaries are rendered as colored rectangles using Leaflet rectangles. School markers use '
    'custom circle markers color-coded by health status (green = good, yellow = warning, red = critical).'
)

h2('9.3 Chart.js — Analytics')
para(
    'Chart.js 4.4.9 provides three visualization types on the Analytics view:'
)
bullet('Doughnut chart — School health distribution (good/warning/critical counts)')
bullet('Bar chart — Schools per constituency')
bullet('Histogram/bar chart — Score distribution across all schools')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 10. SECURITY DESIGN
# ═══════════════════════════════════════════════════════════

h1('10. Security Design')

h2('10.1 Authentication Architecture')
para(
    'KEDIS uses a JWT-based authentication system with httpOnly cookies for API security and sessionStorage '
    'for frontend state synchronization.'
)
bullet('JWT signed with HS256 algorithm using a configurable secret (JWT_SECRET env var)')
bullet('Default development secret: "kedis-dev-secret-change-in-production" — MUST be changed in production')
bullet('Session duration: 8 hours')
bullet('Cookie attributes: HttpOnly, SameSite=Lax, Path=/, Secure in production')
bullet('Password hashing: bcryptjs with salt rounds')

h2('10.2 Password Policy')
add_styled_table(doc,
    ['Policy', 'Specification'],
    [
        ('Storage', 'bcrypt hash (never plaintext)'),
        ('Default Admin Password', '<rotated>!'),
        ('Default Agent Password', '<rotated>!'),
        ('Minimum Length', 'Not enforced (recommend 8+)'),
        ('Rate Limiting', 'Not implemented (recommend adding)'),
    ],
    col_widths=[2.5, 4.5]
)

h2('10.3 API Security')
bullet('No CORS configuration needed — API and frontend are served from the same Vercel domain')
bullet('Database credentials stored in Vercel environment variables (DATABASE_URL, JWT_SECRET)')
bullet('API keys for Pinata IPFS are currently hardcoded — should be moved to environment variables for production')
bullet('No CSRF protection implemented — recommended for production deployment')

h2('10.4 Data Protection')
bullet('All API communication is HTTPS (enforced by Vercel)')
bullet('Database connection uses TLS (Neon default)')
bullet('No PII beyond names and contact numbers stored')
bullet('No encryption at rest for database (Neon provides disk-level encryption)')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 11. DEPLOYMENT & DEVOPS
# ═══════════════════════════════════════════════════════════

h1('11. Deployment & DevOps')

h2('11.1 Hosting Platform')
para('KEDIS is deployed on Vercel using the following configuration:')
add_styled_table(doc,
    ['Configuration', 'Value'],
    [
        ('Framework', 'null (static + serverless functions)'),
        ('Build Command', 'npm run build:css (Tailwind compilation)'),
        ('Output Directory', '. (project root)'),
        ('Static Serving', 'HTML, JS, CSS, assets served from root'),
        ('API Functions', '/api/* → Vercel serverless functions'),
    ],
    col_widths=[2.5, 4.5]
)

h2('11.2 Environment Variables')
para('The following environment variables must be configured in Vercel:')
add_styled_table(doc,
    ['Variable', 'Purpose', 'Required'],
    [
        ('DATABASE_URL', 'Neon PostgreSQL connection string', 'Yes'),
        ('JWT_SECRET', 'Secret key for JWT signing', 'Yes'),
    ],
    col_widths=[2.5, 4.0, 1.5]
)

h2('11.3 Routing Configuration (vercel.json)')
para('Route rules ensure correct asset serving:')
bullet('/api/(.*) → serverless function execution')
bullet('/dist/(.*), /assets/(.*) → static asset serving')
bullet('/*.html → HTML pages')
bullet('/components/(.*) → Babel-transpiled JSX components')
bullet('/* → fallback to index.html (SPA catch-all)')

h2('11.4 CI/CD Pipeline')
para(
    'The project includes a GitHub Actions workflow (.github/workflows/npm-publish.yml) that triggers on '
    'GitHub releases. It runs npm ci and npm test. Note that there is currently no test script configured '
    '— npm test will fail. CI is release-gated only.'
)

h2('11.5 Local Development')
para('To run the system locally:')
bullet('Command: npm run dev or npm start (runs npx serve .)')
bullet('Access: Open http://localhost:3000/index.html in browser')
bullet('API: Vercel-style serverless functions are served at /api/*')
bullet('CSS Build: npm run build:css (compiles Tailwind)')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 12. PWA & OFFLINE STRATEGY
# ═══════════════════════════════════════════════════════════

h1('12. PWA & Offline Strategy')

h2('12.1 Service Worker')
para('The service worker (sw.js) implements a hybrid caching strategy:')
add_styled_table(doc,
    ['Resource Type', 'Strategy', 'Behavior'],
    [
        ('Static assets (HTML, CSS, JS)', 'Cache-first', 'Serve from cache, fetch and update in background'),
        ('API calls (/api/*)', 'Network-first', 'Try network first, fall back to cached response'),
        ('Navigation requests', 'Network-first with fallback', 'Serve offline fallback page if no network'),
        ('External CDN resources', 'Cache-first', 'Pre-cached on install for offline availability'),
    ],
    col_widths=[2.5, 2.0, 3.5]
)

h2('12.2 Manifest Configuration')
para('The manifest.json enables "Add to Home Screen" on mobile devices:')
bullet('Name: KEDIS — Kericho Education Data System')
bullet('Theme color: #0a0f1a (matches dark UI theme)')
bullet('Icons: 192x192 and 512x512 PNG variants')
bullet('Display: standalone (full-screen app-like experience)')

h2('12.3 Offline Capabilities')
bullet('Dashboard page can be viewed with cached data')
bullet('Previously loaded school profiles available offline')
bullet('Static assets pre-cached during service worker install')
bullet('API calls degrade gracefully — cached responses serve as fallback')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 13. TESTING STRATEGY
# ═══════════════════════════════════════════════════════════

h1('13. Testing Strategy')

h2('13.1 Current State')
para(
    'The project currently has NO automated tests. There is no test script configured in package.json, '
    'and the CI workflow\'s npm test step will fail. This is a known gap that should be addressed.'
)

h2('13.2 Recommended Testing Approach')
para('For a production government system, the following test coverage is recommended:')
add_styled_table(doc,
    ['Test Type', 'Scope', 'Recommended Tool'],
    [
        ('API / Integration Tests', 'All /api/* endpoints, auth flow, DB operations', 'Vitest + supertest'),
        ('Frontend Component Tests', 'React components, state management, rendering', 'Vitest + React Testing Library'),
        ('End-to-End Tests', 'Full user flows: login → dashboard → assessment', 'Playwright or Cypress'),
        ('Database Tests', 'View correctness, constraint validation', 'pgTAP or raw SQL tests'),
        ('Security Tests', 'JWT handling, bcrypt verification, cookie configuration', 'Manual + automated scanning'),
    ],
    col_widths=[2.5, 3.5, 2.0]
)

h2('13.3 Test Data Strategy')
bullet('Use a separate test database (Neon branch) for integration tests')
bullet('Seed with known data for predictable assertions')
bullet('Clean up after each test run')
bullet('Test both the census base and merged newer-source schools from the seed pipeline')

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 14. GLOSSARY
# ═══════════════════════════════════════════════════════════

h1('14. Glossary')

add_styled_table(doc,
    ['Term', 'Definition'],
    [
        ('KEDIS', 'Kericho Education Data & Information System — the platform documented herein'),
        ('God\'s Eye', 'Internal codename for the KEDIS project'),
        ('Constituency', 'An electoral/administrative division within Kericho County (Ainamoi, Soin/Sigowet, Bureti, Belgut, Kipkelion West, Kipkelion East)'),
        ('ECDE', 'Early Childhood Development Education — pre-primary school phase'),
        ('Health Status', 'Aggregate condition rating: good (green), warning (amber), critical (red)'),
        ('Field Agent', 'Inspector role with assessment submission privileges'),
        ('School Digital Twin', 'Comprehensive virtual representation of a physical school\'s status'),
        ('JWT', 'JSON Web Token — used for stateless authentication'),
        ('httpOnly Cookie', 'Cookie flag that prevents JavaScript access, mitigating XSS attacks'),
        ('bcrypt', 'Adaptive password hashing function with configurable work factor'),
        ('Neon', 'Serverless PostgreSQL database platform with HTTP-driven SQL client'),
        ('Pinata IPFS', 'IPFS pinning service for decentralized file storage'),
        ('Serverless Function', 'Ephemeral compute unit on Vercel (Node.js) that handles API requests'),
        ('PWA', 'Progressive Web App — web application with native app-like capabilities'),
        ('Service Worker', 'Background script enabling offline caching and push notifications'),
        ('S:T Ratio', 'Student-to-Teacher ratio (national benchmark: 25:1)'),
        ('LEA', 'Letterkenny Electoral Area (placeholder — not used in current schema)'),
        ('CDN', 'Content Delivery Network — geographically distributed cache for static assets'),
    ],
    col_widths=[2.0, 5.5]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════
# 15. APPENDIX
# ═══════════════════════════════════════════════════════════

h1('15. Appendix')

h2('A. Database Schema (SQL)')
para('The full database schema is defined in db/schema.sql and includes:')
bullet('CREATE TABLE IF NOT EXISTS for all 6 tables')
bullet('school_overview view with JOIN aggregations')
bullet('Seed data for 1,608 real schools, 6 constituencies, facilities, and capacity')
bullet('setval() for sequence initialization')
info_box(
    'Full schema SQL is available in the repository at: db/schema.sql\n'
    'Full demo seed SQL is available at: db/seed_demo.sql'
)

h2('B. Project File Structure')
add_styled_table(doc,
    ['Path', 'Description'],
    [
        ('/index.html', 'Landing/marketing page'),
        ('/login.html', 'Authentication page'),
        ('/dashboard.html', 'Management dashboard (React SPA)'),
        ('/school.html', 'School digital twin (React SPA)'),
        ('/field-dashboard.html', 'Field agent portal'),
        ('/app.js', 'Dashboard React root component'),
        ('/school-app.js', 'School twin React root component'),
        ('/sw.js', 'Service Worker (PWA)'),
        ('/manifest.json', 'PWA manifest'),
        ('/assets/auth.js', 'Authentication module'),
        ('/components/*.js', 'React components (13 files)'),
        ('/api/schools.js', 'Schools CRUD API'),
        ('/api/assessment.js', 'Field assessment submission API'),
        ('/api/upload.js', 'Photo upload to IPFS API'),
        ('/api/seed.js', 'Database seeder API'),
        ('/api/auth/login.js', 'Authentication login API'),
        ('/api/auth/logout.js', 'Authentication logout API'),
        ('/api/auth/me.js', 'Session verification API'),
        ('/api/auth/setup.js', 'Users table setup API'),
        ('/db/schema.sql', 'Database schema + seed data'),
        ('/db/seed_demo.sql', 'Legacy demo data (superseded by real census seed)'),
        ('/db/seed_kericho_real.sql', 'Real Kericho seed (1,608 schools: census + merged newer sources)'),
        ('/db/seed_neon.js', 'Neon DB seeding script'),
        ('/vercel.json', 'Vercel deployment configuration'),
        ('/tailwind.config.js', 'Tailwind CSS configuration'),
        ('/postcss.config.js', 'PostCSS configuration'),
        ('/package.json', 'Project metadata and dependencies'),
    ],
    col_widths=[2.5, 4.5]
)

h2('C. Key Dependencies')
add_styled_table(doc,
    ['Dependency', 'Version', 'Purpose'],
    [
        ('React', '18 (CDN)', 'UI framework for dashboard and school twin'),
        ('Babel Standalone', '7 (CDN)', 'In-browser JSX transpilation'),
        ('Tailwind CSS', '3.4.19', 'Utility-first CSS framework'),
        ('Leaflet', '1.9.4 (CDN)', 'Interactive map rendering'),
        ('Chart.js', '4.4.9 (CDN)', 'Data visualization charts'),
        ('Lucide Static', '0.516.0 (CDN)', 'Icon set'),
        ('@neondatabase/serverless', '^1.0.0', 'HTTP-driven PostgreSQL client'),
        ('bcryptjs', '^3.0.3', 'Password hashing and verification'),
        ('jsonwebtoken', '^9.0.3', 'JWT creation and verification'),
        ('pg', '^8.22.0', 'Node.js PostgreSQL driver (fallback)'),
        ('autoprefixer', '^10.5.4', 'PostCSS auto-prefixing'),
        ('postcss', '^8.5.24', 'CSS post-processing'),
    ],
    col_widths=[2.5, 1.5, 4.0]
)

h2('D. Revision History')
add_styled_table(doc,
    ['Version', 'Date', 'Author', 'Changes'],
    [
        ('1.0', '30 July 2026', 'Documentation Team', 'Initial complete system documentation'),
    ],
    col_widths=[1.0, 1.5, 2.0, 3.5]
)

doc.add_paragraph()
doc.add_paragraph()

# End note
p_end = doc.add_paragraph()
p_end.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p_end.add_run('— End of Document —')
run.font.size = Pt(10)
run.font.color.rgb = MUTED
run.italic = True

# ── Save ──────────────────────────────────────────────────
output_path = os.path.expanduser('~/godseye/KEDIS_System_Documentation_v1.0.docx')
doc.save(output_path)
print(f'Document saved to: {output_path}')
