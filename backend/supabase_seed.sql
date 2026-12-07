-- ============================================================================
-- GRPMIS Clean Full Database Schema Upgrade & Seeder for Supabase (PostgreSQL)
-- Run this entire script ONCE in the Supabase SQL Editor.
--
-- What this does:
--   1. Creates all 12 GRPMIS tables (if missing) & upgrades any missing columns
--   2. Cleanly resets all GRPMIS tables (TRUNCATE ... RESTART IDENTITY CASCADE)
--   3. Seeds EXACTLY 3 institutional users (2 Graduate Students + 1 Faculty Adviser):
--        - jhey.ebro@chmsu.edu.ph      / Chmsu@2026   (Graduate Student)
--        - mc.villanueva@chmsu.edu.ph  / Chmsu@2026   (Graduate Student)
--        - roberto.reyes@chmsu.edu.ph  / Adviser@2026 (Faculty Adviser)
--   4. Seeds ALL system records (topics, publications, milestones, feedback,
--      consultations, resources, managed users, evaluations, reports, audit logs)
--   5. Reloads PostgREST schema cache so the API sees every new table & column
-- ============================================================================

-- 1. Ensure all 12 tables exist
create table if not exists public.grpmis_users (
  id bigint generated always as identity primary key,
  email text unique not null,
  full_name text not null,
  initials text not null,
  role text not null default 'Graduate Student',
  program text not null default 'Master of Science in Education · Thesis Track',
  research_progress integer not null default 0,
  readiness_score integer not null default 0,
  strict_privacy boolean not null default true,
  email_updates boolean not null default true,
  notifications_read boolean not null default false,
  password_hash text not null default ''
);

create table if not exists public.grpmis_progress_items (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  label text not null,
  value integer not null,
  status text not null,
  tone text not null
);

create table if not exists public.grpmis_research_topics (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  title text not null,
  category text not null default 'Thesis',
  adviser text not null default 'Dr. Roberto Reyes',
  ethics_code text not null default 'CHMSU-REC-2026-041',
  abstract text not null default '',
  phase text not null default 'Data Collection',
  progress integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.grpmis_publications (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  title text not null,
  journal text not null,
  authors text not null default '',
  manuscript_type text not null default 'Journal Article',
  status text not null default 'Drafting',
  target_date text not null default '2026-12-15',
  submission_date text not null default '',
  review_status text not null default 'Not yet submitted',
  revision_status text not null default 'None',
  publication_date text not null default '',
  doi text not null default '',
  checks jsonb not null default '[true, true, true, false, false]'::jsonb
);

create table if not exists public.grpmis_milestones (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  date text not null,
  month text not null,
  title text not null,
  meta text not null,
  status text not null,
  completed boolean not null default false
);

create table if not exists public.grpmis_adviser_feedback (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  adviser_name text not null,
  adviser_initials text not null,
  time_label text not null,
  comment text not null,
  section text not null,
  acknowledged boolean not null default false,
  reply text not null default ''
);

create table if not exists public.grpmis_consultations (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  adviser_name text not null,
  date_label text not null,
  modality text not null,
  topic text not null,
  notes text not null default '',
  follow_up text not null default '',
  completed boolean not null default false
);

create table if not exists public.grpmis_resources (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  title text not null,
  category text not null,
  file_type text not null,
  description text not null,
  version text not null default 'v2026.1',
  updated_at timestamptz not null default now(),
  content_preview text not null default ''
);

create table if not exists public.grpmis_managed_users (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null,
  program text not null,
  active boolean not null default true,
  research_progress integer not null default 0,
  research_stage text not null default 'Proposal',
  publication_status text not null default 'Drafting'
);

create table if not exists public.grpmis_evaluations (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  respondent_role text not null,
  program text not null,
  functionality integer not null,
  usability integer not null,
  accessibility integer not null,
  performance integer not null,
  security integer not null,
  usefulness integer not null,
  acceptance integer not null,
  comments text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.grpmis_reports (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  title text not null,
  report_type text not null default 'Semester Progress Summary',
  research_progress integer not null,
  readiness_score integer not null,
  completed_milestones integer not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.grpmis_audit_logs (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.grpmis_users(id) on delete cascade,
  module text not null,
  action text not null,
  created_at timestamptz not null default now()
);

-- 2. Upgrade existing tables with any missing columns (safe / idempotent)
alter table public.grpmis_users add column if not exists password_hash text not null default '';
alter table public.grpmis_publications add column if not exists submission_date text not null default '';
alter table public.grpmis_publications add column if not exists review_status text not null default 'Not yet submitted';
alter table public.grpmis_publications add column if not exists revision_status text not null default 'None';
alter table public.grpmis_publications add column if not exists publication_date text not null default '';
alter table public.grpmis_adviser_feedback add column if not exists reply text not null default '';
alter table public.grpmis_reports add column if not exists report_type text not null default 'Semester Progress Summary';
alter table public.grpmis_reports add column if not exists notes text not null default '';

-- 3. Cleanly reset all GRPMIS tables before seeding
truncate table
  public.grpmis_audit_logs,
  public.grpmis_evaluations,
  public.grpmis_managed_users,
  public.grpmis_resources,
  public.grpmis_consultations,
  public.grpmis_reports,
  public.grpmis_adviser_feedback,
  public.grpmis_milestones,
  public.grpmis_publications,
  public.grpmis_research_topics,
  public.grpmis_progress_items,
  public.grpmis_users
restart identity cascade;

-- 4. Seed EXACTLY 3 institutional users + ALL system records
do $$
declare
  v_student1_id bigint;
  v_student2_id bigint;
  v_faculty_id bigint;
begin
  -- User 1: Graduate Student (Jhey Ree Ebro / Chmsu@2026)
  insert into public.grpmis_users (
    email, full_name, initials, role, program,
    research_progress, readiness_score, strict_privacy, email_updates, notifications_read, password_hash
  ) values (
    'jhey.ebro@chmsu.edu.ph',
    'Jhey Ree Ebro',
    'JE',
    'Graduate Student',
    'Master of Science in Education · Thesis Track',
    71,
    80,
    true,
    true,
    false,
    'pbkdf2_sha256$120000$1bb29f470d5c9254c1a8c96d635a79c5$190dd808cd4ec11f50630b014d418d59cf7d55a5f0943036caa62433996dc47a'
  ) returning id into v_student1_id;

  -- User 2: Graduate Student (Maria Clarisse Villanueva / Chmsu@2026)
  insert into public.grpmis_users (
    email, full_name, initials, role, program,
    research_progress, readiness_score, strict_privacy, email_updates, notifications_read, password_hash
  ) values (
    'mc.villanueva@chmsu.edu.ph',
    'Maria Clarisse Villanueva',
    'MV',
    'Graduate Student',
    'Master of Science in Information Technology · Thesis Track',
    91,
    90,
    true,
    true,
    false,
    'pbkdf2_sha256$120000$11a719dc4f90d6462a9c15b3acf005ef$1e03114239738e9824a6c843dda0e5d8b5bd60e6901a7aa978c0c4e2e0f4287e'
  ) returning id into v_student2_id;

  -- User 3: Faculty Adviser (Dr. Roberto Reyes / Adviser@2026)
  insert into public.grpmis_users (
    email, full_name, initials, role, program,
    research_progress, readiness_score, strict_privacy, email_updates, notifications_read, password_hash
  ) values (
    'roberto.reyes@chmsu.edu.ph',
    'Dr. Roberto Reyes',
    'RR',
    'Faculty Adviser',
    'College of Education · Graduate Faculty',
    100,
    100,
    true,
    true,
    true,
    'pbkdf2_sha256$120000$4fab2fd4d154a4b7b2ea0091f32477af$eed3b1a55f22b9574c533b85f6aa219512936da4899f7709a34865bf22905b76'
  ) returning id into v_faculty_id;

  -- Progress Items (7 stages for Student 1 + 7 stages for Student 2)
  insert into public.grpmis_progress_items (user_id, label, value, status, tone) values
    (v_student1_id, 'Research Proposal Status', 100, 'Complete', 'emerald'),
    (v_student1_id, 'Adviser Review & Endorsement', 100, 'Complete', 'emerald'),
    (v_student1_id, 'Ethics Review Status (REC)', 100, 'Complete', 'emerald'),
    (v_student1_id, 'Data Collection Status', 76, 'In progress', 'blue'),
    (v_student1_id, 'Data Analysis Status', 58, 'In progress', 'blue'),
    (v_student1_id, 'Manuscript Preparation', 45, 'In progress', 'amber'),
    (v_student1_id, 'Research Completion & Defense', 20, 'In progress', 'amber'),
    (v_student2_id, 'Research Proposal Status', 100, 'Complete', 'emerald'),
    (v_student2_id, 'Adviser Review & Endorsement', 100, 'Complete', 'emerald'),
    (v_student2_id, 'Ethics Review Status (REC)', 100, 'Complete', 'emerald'),
    (v_student2_id, 'Data Collection Status', 100, 'Complete', 'emerald'),
    (v_student2_id, 'Data Analysis Status', 96, 'Complete', 'emerald'),
    (v_student2_id, 'Manuscript Preparation', 88, 'In progress', 'blue'),
    (v_student2_id, 'Research Completion & Defense', 55, 'In progress', 'blue');

  -- Research Topics (all 4 studies from system for Student 1 + 2 studies for Student 2)
  insert into public.grpmis_research_topics (user_id, title, category, adviser, ethics_code, abstract, phase, progress) values
    (
      v_student1_id,
      'Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers',
      'Thesis',
      'Dr. Roberto Reyes',
      'CHMSU-REC-2026-041',
      'Investigates the impact of structured digital scaffolding modules on non-routine mathematical problem-solving proficiency among 180 pre-service educators.',
      'Data Collection',
      76
    ),
    (
      v_student1_id,
      'Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas',
      'Action Research',
      'Dr. Andrea Lim',
      'CHMSU-REC-2026-089',
      'Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries.',
      'Data Analysis',
      64
    ),
    (
      v_student1_id,
      'Formative AI-Assisted Feedback Loops in Graduate Academic Writing Seminars',
      'Institutional Study',
      'Prof. Miguel Santos',
      'CHMSU-REC-2026-112',
      'Explores how rubric-aligned formative feedback interventions affect literature synthesis quality and citation accuracy among graduate students.',
      'Ethics Review',
      42
    ),
    (
      v_student1_id,
      'Baseline Assessment of Research Mentorship Satisfaction in State University Graduate Programs',
      'Capstone',
      'Dr. Roberto Reyes',
      'CHMSU-REC-2025-214',
      'Completed descriptive-correlational study identifying key adviser communication practices that significantly predict on-time thesis completion rates.',
      'Research Completion',
      100
    ),
    (
      v_student2_id,
      'Cloud-Native Telemetry and Anomaly Detection for Campus Learning Management Systems',
      'Thesis',
      'Dr. Roberto Reyes',
      'CHMSU-REC-2026-067',
      'Designs a lightweight real-time observability pipeline to detect student disengagement patterns and service bottlenecks across university LMS deployments.',
      'Manuscript Preparation',
      91
    ),
    (
      v_student2_id,
      'Zero-Trust Authentication Benchmarks for Public University Research Portals',
      'Action Research',
      'Dr. Andrea Lim',
      'CHMSU-REC-2026-103',
      'Evaluates PBKDF2, passkey, and role-scoped token workflows for securing graduate thesis repositories in compliance with RA 10173.',
      'Data Analysis',
      82
    );

  -- Publications (all 4 manuscripts from system for Student 1 + 2 manuscripts for Student 2)
  insert into public.grpmis_publications (
    user_id, title, journal, authors, manuscript_type, status,
    target_date, submission_date, review_status, revision_status, publication_date, doi, checks
  ) values
    (
      v_student1_id,
      'Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms',
      'Philippine Journal of Educational Measurement & Research',
      'Jhey Ree Ebro, R. Reyes',
      'Journal Article',
      'Under Peer Review',
      '2026-12-18',
      '2026-11-12',
      'External Peer Review (2 Reviewers)',
      'Minor Revision Pending',
      '',
      '10.5281/pjemr.2026.0142',
      '[true, true, true, true, true]'::jsonb
    ),
    (
      v_student1_id,
      'Designing Privacy-Preserving Graduate Research Dashboards for State Universities',
      'ASEAN Higher Education Technology Conference 2026',
      'Jhey Ree Ebro, A. Lim',
      'Conference Paper',
      'Internal Review',
      '2027-01-25',
      '',
      'Adviser Pre-Submission Screening',
      'Formatting Check',
      '',
      '',
      '[true, true, true, true, false]'::jsonb
    ),
    (
      v_student1_id,
      'Open-Access Metadata Standards for Regional Graduate Thesis Repositories',
      'Journal of Philippine Librarianship & Information Studies',
      'Jhey Ree Ebro, A. Lim, M. Santos',
      'Journal Article',
      'Drafting',
      '2027-03-10',
      '',
      'Not yet submitted',
      'None',
      '',
      '',
      '[true, true, false, false, false]'::jsonb
    ),
    (
      v_student1_id,
      'Mentorship Communication Patterns and Thesis Completion Outcomes in Public HEIs',
      'CHMSU Graduate Research Journal (Vol. 14, Issue 2)',
      'Jhey Ree Ebro, R. Reyes',
      'Journal Article',
      'Published',
      '2026-08-30',
      '2026-05-14',
      'Accepted & Proofed',
      'Completed',
      '2026-08-30',
      '10.5281/chmsu.grj.2026.1402',
      '[true, true, true, true, true]'::jsonb
    ),
    (
      v_student2_id,
      'Real-Time Telemetry Pipelines for Predicting Graduate Course Bottlenecks',
      'Philippine Computing Journal',
      'Maria Clarisse Villanueva, R. Reyes',
      'Journal Article',
      'Accepted',
      '2026-12-20',
      '2026-09-18',
      'Accepted with Minor Copyedits',
      'Final Proof Submitted',
      '',
      '10.5281/pcj.2026.0881',
      '[true, true, true, true, true]'::jsonb
    ),
    (
      v_student2_id,
      'Role-Scoped Access Governance in State University Research Systems',
      'International Conference on Educational Information Systems 2026',
      'Maria Clarisse Villanueva, A. Lim',
      'Conference Paper',
      'Under Peer Review',
      '2027-02-14',
      '2026-11-28',
      'External Peer Review (2 Reviewers)',
      'Awaiting Reviewer Comments',
      '',
      '',
      '[true, true, true, true, false]'::jsonb
    );

  -- Milestones (all 7 milestones from system for Student 1 + 4 for Student 2)
  insert into public.grpmis_milestones (user_id, date, month, title, meta, status, completed) values
    (v_student1_id, '12', 'SEP', 'Thesis proposal defense approved', 'Passed with minor revisions · Panel A', 'Scheduled', true),
    (v_student1_id, '28', 'OCT', 'REC ethics clearance certificate issued', 'Protocol CHMSU-REC-2026-041', 'Priority', true),
    (v_student1_id, '18', 'NOV', 'Submit revised Chapter 3 methodology', 'Due in 3 days · Upload to adviser portal', 'Priority', false),
    (v_student1_id, '24', 'NOV', 'Adviser consultation & dataset audit', '10:00 AM · Graduate Research Hub Room 204', 'Scheduled', false),
    (v_student1_id, '06', 'DEC', 'Graduate research colloquium', '15-minute oral presentation slot', 'Upcoming', false),
    (v_student1_id, '14', 'DEC', 'Statistical validation with consultant', '2:00 PM · SPSS/R output verification', 'Scheduled', false),
    (v_student1_id, '22', 'JAN', 'Pre-oral defense manuscript submission', 'Submit 4 bound copies to Graduate Office', 'Priority', false),
    (v_student2_id, '05', 'SEP', 'Thesis proposal defense approved', 'Unanimous approval · IT Panel B', 'Scheduled', true),
    (v_student2_id, '19', 'OCT', 'Campus LMS telemetry dataset approved', 'Protocol CHMSU-REC-2026-067', 'Priority', true),
    (v_student2_id, '30', 'NOV', 'Chapter 4 & 5 adviser pre-oral review', 'Reviewed with Dr. Roberto Reyes', 'Scheduled', true),
    (v_student2_id, '16', 'DEC', 'Final oral defense presentation', '9:00 AM · Graduate Studies AVR', 'Priority', false);

  -- Adviser Feedback (all 4 feedback threads from system for Student 1 + 2 for Student 2)
  insert into public.grpmis_adviser_feedback (user_id, adviser_name, adviser_initials, time_label, comment, section, acknowledged, reply) values
    (
      v_student1_id,
      'Dr. Roberto Reyes',
      'DR',
      '2 hours ago',
      'Strengthen the alignment between your conceptual framework diagram and the moderator variables presented in Table 4. The quasi-experimental dataset is progressing very well.',
      'Chapter 3 · Methodology',
      false,
      ''
    ),
    (
      v_student1_id,
      'Dr. Andrea Lim',
      'AL',
      'Yesterday',
      'Include the Cronbach''s alpha reliability coefficients and pilot-test sample demographics in Appendix C prior to pre-oral routing.',
      'Instrument Validation',
      false,
      ''
    ),
    (
      v_student1_id,
      'Prof. Miguel Santos',
      'MS',
      '3 days ago',
      'Check normality assumptions using Shapiro-Wilk before running ANCOVA on the posttest scores; document effect sizes (partial eta squared).',
      'Chapter 4 · Statistical Plan',
      true,
      'Completed Shapiro-Wilk diagnostics and added partial eta squared reporting to the analysis script.'
    ),
    (
      v_student1_id,
      'Dr. Roberto Reyes',
      'DR',
      '2 weeks ago',
      'Literature synthesis in Section 2.3 is thorough. Add two recent 2025 ASEAN teacher-education citations to strengthen regional context.',
      'Chapter 2 · Literature Review',
      true,
      'Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references.'
    ),
    (
      v_student2_id,
      'Dr. Roberto Reyes',
      'DR',
      '5 hours ago',
      'Excellent benchmark comparisons in Chapter 4. Add a brief latency-vs-throughput summary table before final defense routing.',
      'Chapter 4 · Results & Discussion',
      false,
      ''
    ),
    (
      v_student2_id,
      'Dr. Andrea Lim',
      'AL',
      '4 days ago',
      'Ensure the RA 10173 data retention schedule is explicitly referenced in Section 3.5.',
      'Chapter 3 · Ethics & Security',
      true,
      'Added RA 10173 retention policy citation and anonymization workflow diagram.'
    );

  -- Consultations (all 2 consultations from system for Student 1 + 2 for Student 2)
  insert into public.grpmis_consultations (user_id, adviser_name, date_label, modality, topic, notes, follow_up, completed) values
    (
      v_student1_id,
      'Dr. Roberto Reyes',
      'Nov 24, 2026 · 10:00 AM',
      'In-Person · Graduate Research Hub',
      'Chapter 3 Sampling & Conceptual Framework Alignment',
      'Reviewed quasi-experimental group matching and verified instrument administration schedule.',
      'Revise Table 4 moderator variables and re-upload Chapter 3 PDF.',
      false
    ),
    (
      v_student1_id,
      'Prof. Miguel Santos',
      'Nov 10, 2026 · 2:00 PM',
      'Online · Google Meet',
      'ANCOVA Normality & Effect Size Diagnostics',
      'Walked through SPSS/R scripts for Shapiro-Wilk and Levene''s homogeneity checks.',
      'Attach diagnostic appendix tables to Chapter 4 draft.',
      true
    ),
    (
      v_student2_id,
      'Dr. Roberto Reyes',
      'Dec 09, 2026 · 1:30 PM',
      'In-Person · Graduate Research Hub',
      'Pre-Oral Defense Slide Deck & Telemetry Findings Review',
      'Verified anomaly detection precision/recall figures and defense Q&A talking points.',
      'Finalize bound manuscript copies for panel distribution.',
      false
    ),
    (
      v_student2_id,
      'Dr. Andrea Lim',
      'Nov 18, 2026 · 3:00 PM',
      'Online · Google Meet',
      'Zero-Trust Authentication Threat Model Walkthrough',
      'Confirmed OWASP ASVS alignment and session token expiration controls.',
      'Append threat-model matrix to Appendix B.',
      true
    );

  -- Shared Institutional Resources (all 6 resources from system, published by Faculty Adviser)
  insert into public.grpmis_resources (user_id, title, category, file_type, description, version, content_preview) values
    (
      v_faculty_id,
      'CHMSU Graduate Thesis & Dissertation Formatting Manual',
      'Research Guidelines',
      'PDF Guide',
      'Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.',
      'v2026.2',
      E'# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Font: Times New Roman 12pt or Public Sans 11pt\n- Citation Style: APA 7th Edition\n- Required Sections: Title Page, Approval Sheet, Abstract, Chapters 1-5, References, Appendices.'
    ),
    (
      v_faculty_id,
      'IMRaD & Thesis Proposal Manuscript Template',
      'Research Templates',
      'DOCX / MD',
      'Structured graduate proposal and IMRaD manuscript template with pre-formatted headings, abstract limits, and tables.',
      'v2026.1',
      E'# Graduate Research Proposal Template\n## Chapter 1: Introduction\n- Background of the Study\n- Statement of the Problem\n- Conceptual Framework\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology\n- Research Design, Respondents, Instrument Validity & Reliability, Ethical Considerations.'
    ),
    (
      v_faculty_id,
      'CHMSU Journal Submission & Peer-Review Guidelines',
      'Publication Guidelines',
      'PDF Guide',
      'Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.',
      'v2026.1',
      E'# Publication & Peer-Review Guidelines\n1. Verify target journal indexing (CHED / ASEAN Citation Index / Scopus).\n2. Ensure plagiarism similarity index is below 15%.\n3. Prepare itemized Response to Reviewers matrix for revisions.'
    ),
    (
      v_faculty_id,
      'Research Ethics Committee (REC) Protocol & Data Privacy Policy',
      'Institutional Research Policies',
      'Policy Doc',
      'University policy on human participant consent, anonymization, data retention, and Data Privacy Act (RA 10173) compliance.',
      'v2025.4',
      E'# Institutional Research Ethics & Privacy Policy\n- All studies involving human participants require REC clearance prior to fieldwork.\n- Store informed consent forms securely and strip direct identifiers from analytic datasets.'
    ),
    (
      v_faculty_id,
      'REC Form 2A · Ethics Clearance & Adviser Endorsement Form',
      'Research Forms',
      'Fillable Form',
      'Official routing form required before proposal defense and ethics board evaluation.',
      'v2026.1',
      E'# REC Form 2A — Ethics Clearance Application\n- Researcher Name:\n- Graduate Program:\n- Research Title:\n- Assigned Adviser Signature:\n- Attached Instruments & Consent Form Checklist.'
    ),
    (
      v_faculty_id,
      'Quantitative & Qualitative Data Analysis Workshop Pack',
      'Relevant Learning Materials',
      'Workshop Deck',
      'Applied reference covering Cronbach''s alpha, Shapiro-Wilk tests, ANCOVA, and Braun & Clarke thematic coding.',
      'v2026.1',
      E'# Graduate Data Analysis Reference\n- Reliability: Cronbach''s alpha >= 0.70\n- Parametric tests: Verify normality (Shapiro-Wilk) and homogeneity (Levene).\n- Qualitative rigor: Member checking and inter-coder agreement.'
    );

  -- Managed Users Directory (all 6 Graduate Student & Faculty Adviser cohort entries from system)
  insert into public.grpmis_managed_users (
    user_id, full_name, email, role, program, active, research_progress, research_stage, publication_status
  ) values
    (v_faculty_id, 'Jhey Ree Ebro', 'jhey.ebro@chmsu.edu.ph', 'Graduate Student', 'Master of Science in Education', true, 71, 'Data Collection', 'Under Peer Review'),
    (v_faculty_id, 'Maria Clarisse Villanueva', 'mc.villanueva@chmsu.edu.ph', 'Graduate Student', 'Master of Science in Information Technology', true, 91, 'Manuscript Preparation', 'Accepted'),
    (v_faculty_id, 'Paolo Lorenzo Navarro', 'pl.navarro@chmsu.edu.ph', 'Graduate Student', 'Master of Public Administration', true, 58, 'Ethics Review', 'Drafting'),
    (v_faculty_id, 'Angela Mae Bautista', 'am.bautista@chmsu.edu.ph', 'Graduate Student', 'Doctor of Philosophy in Education', true, 100, 'Research Completion', 'Published'),
    (v_faculty_id, 'Dr. Roberto Reyes', 'roberto.reyes@chmsu.edu.ph', 'Faculty Adviser', 'College of Education', true, 100, 'Adviser Review', 'Published'),
    (v_faculty_id, 'Dr. Andrea Lim', 'andrea.lim@chmsu.edu.ph', 'Faculty Adviser', 'Graduate Studies Faculty', true, 100, 'Adviser Review', 'Published');

  -- System Evaluations (ISO 25010 / TAM pilot evaluations across all 3 accounts)
  insert into public.grpmis_evaluations (
    user_id, respondent_role, program, functionality, usability, accessibility, performance, security, usefulness, acceptance, comments
  ) values
    (v_student1_id, 'Graduate Student', 'Master of Science in Education', 5, 5, 4, 5, 5, 5, 5, 'Centralizes chapter tracking and adviser feedback in one dashboard.'),
    (v_student2_id, 'Graduate Student', 'Master of Science in Information Technology', 5, 5, 5, 5, 5, 5, 5, 'Real-time adviser sync and manuscript readiness checklists keep pre-oral preparation structured.'),
    (v_faculty_id, 'Faculty Adviser', 'College of Education', 5, 4, 5, 5, 5, 5, 5, 'Consultation records and revision logs reduce email back-and-forth.');

  -- Reports (all 3 institutional reports from system for Student 1 + 1 for Student 2)
  insert into public.grpmis_reports (
    user_id, title, report_type, research_progress, readiness_score, completed_milestones, notes
  ) values
    (
      v_student1_id,
      'Mid-Semester Graduate Progress Snapshot',
      'Semester Progress Summary',
      74,
      68,
      2,
      'Proposal approved by panel; REC ethics clearance issued; pilot data collection completed across two sections.'
    ),
    (
      v_student1_id,
      'Advisory Panel Consultation Packet — Cycle 2',
      'Adviser Review Packet',
      80,
      72,
      2,
      'Compiled Chapter 3 revisions, reliability test tables, and statistical analysis plan for Dr. Reyes and Prof. Santos.'
    ),
    (
      v_student1_id,
      'Q4 Journal Submission Readiness Dossier',
      'Publication Readiness Dossier',
      83,
      80,
      2,
      'PJEMR manuscript passed similarity check (9%) and entered external peer review.'
    ),
    (
      v_student2_id,
      'Pre-Oral Defense Readiness & Publication Summary',
      'Publication Readiness Dossier',
      91,
      90,
      3,
      'PCJ manuscript accepted with minor copyedits; final oral defense scheduled for Dec 16, 2026.'
    );

  -- Audit Logs (initial clean system events for all 3 accounts)
  insert into public.grpmis_audit_logs (user_id, module, action) values
    (v_student1_id, 'Auth', 'Seeded Graduate Student workspace (Jhey Ree Ebro)'),
    (v_student1_id, 'Research', 'Synced 4 research studies, 4 manuscripts, and 7 milestones'),
    (v_student2_id, 'Auth', 'Seeded Graduate Student workspace (Maria Clarisse Villanueva)'),
    (v_faculty_id, 'Auth', 'Seeded Faculty Adviser account (Dr. Roberto Reyes)'),
    (v_faculty_id, 'Resources', 'Published 6 institutional research resources and cohort directory');
end $$;

-- 5. Reload PostgREST schema cache so API sees all new tables & columns immediately
notify pgrst, 'reload schema';

-- 6. Verification summary (shows exact row counts across all 12 tables)
select 'grpmis_users' as table_name, count(*) as row_count from public.grpmis_users
union all select 'grpmis_progress_items', count(*) from public.grpmis_progress_items
union all select 'grpmis_research_topics', count(*) from public.grpmis_research_topics
union all select 'grpmis_publications', count(*) from public.grpmis_publications
union all select 'grpmis_milestones', count(*) from public.grpmis_milestones
union all select 'grpmis_adviser_feedback', count(*) from public.grpmis_adviser_feedback
union all select 'grpmis_consultations', count(*) from public.grpmis_consultations
union all select 'grpmis_resources', count(*) from public.grpmis_resources
union all select 'grpmis_managed_users', count(*) from public.grpmis_managed_users
union all select 'grpmis_evaluations', count(*) from public.grpmis_evaluations
union all select 'grpmis_reports', count(*) from public.grpmis_reports
union all select 'grpmis_audit_logs', count(*) from public.grpmis_audit_logs
order by table_name;
