-- ============================================================================
-- CampusBuild — Large Realistic Test Dataset (Safe & Easy to Clean Up)
-- ============================================================================
-- Populates rich Indian cross-college test data across:
--   • 12 Projects (Project, Hackathon, Startup, Research; Public & Campus Only)
--   • 8 Hackathons & Events (Online, Hybrid, In-Person)
--   • 18 Project Tasks (To Do, In Progress, Done across multiple assignees)
--   • 12 Project Milestones (with realistic due dates)
--   • 10 Idea Feedback Comments
--   • 10 Community Forum Posts (all 6 topics)
-- All seeded IDs start with 'seed-' so you can remove them cleanly anytime!
-- ============================================================================

do $$
declare
  v_uid uuid;
  v_name text := 'CampusBuild Tester';
  v_handle text := 'tester';
  v_college text := 'IIT Delhi';
  v_avatar text := null;
begin
  -- Grab the first real user account (your account) to satisfy FK constraints
  select u.id,
         coalesce(p.name, split_part(coalesce(u.email, 'student'), '@', 1)),
         coalesce(p.username, 'builder'),
         coalesce(nullif(p.college, 'Your College'), 'IIT Delhi'),
         p.avatar_url
    into v_uid, v_name, v_handle, v_college, v_avatar
    from auth.users u
    left join public.profiles p on p.id = u.id
   order by u.created_at asc
   limit 1;

  if v_uid is null then
    raise exception 'No user found in auth.users. Sign in once first, then re-run this script.';
  end if;

  -- 1. SEED 12 DIVERSE PROJECTS ACROSS COLLEGES, CATEGORIES, STAGES & SKILLS
  insert into public.projects (
    id, owner_id, title, summary, description, college, owner_name, owner_handle, owner_avatar,
    owner_skills, looking_for, members_count, max_members, stage, timeline, category, visibility,
    github_url, figma_url, demo_url
  ) values
  ('seed-p1', v_uid, 'Smart Campus Map',
   'Interactive indoor & outdoor campus navigation with live lab occupancy.',
   'Helping freshmen locate lecture halls, quiet study zones, and open labs in real time. Frontend map layer is ready; we need a Backend & DevOps engineer to power the live sensor API.',
   'IIT Bombay', 'Arjun Mehta', 'arjun.dev', null,
   array['Frontend','UI/UX'], array['Backend','DevOps','Cloud'], 2, 5, 'Building', '4 weeks', 'Project', 'public',
   'https://github.com/campusbuild/smart-campus-map', '', 'https://campusbuildocdec.vercel.app'),

  ('seed-p2', v_uid, 'AI Study Buddy (RAG Notes)',
   'Upload lecture PDFs to generate instant flashcards, quizzes, and doubt chats.',
   'Built for semester exam prep using vector search over student course notes. ML pipeline works locally—looking for Frontend & Prompt Engineering partners to ship our beta.',
   'NIT Trichy', 'Kenji Mori', 'kenji.ml', null,
   array['AI / ML','Data'], array['Frontend','Prompt Eng','UI/UX'], 2, 4, 'Prototype', '3 weeks', 'Startup', 'public',
   'https://github.com/campusbuild/ai-study-buddy', '', ''),

  ('seed-p3', v_uid, 'FinLit — Student Expense Splitter',
   'Automated hostel bill splitting, UPI reminders, and monthly budget analytics.',
   'No more messy Excel sheets for roommates. Track mess extras, Wi-Fi bills, and trips with instant WhatsApp reminders and smart spending insights.',
   'BITS Pilani', 'Niamh Walsh', 'niamh.app', null,
   array['App Dev','Full Stack'], array['Finance','Marketing','Backend'], 3, 5, 'Building', '5 weeks', 'Startup', 'public',
   '', '', ''),

  ('seed-p4', v_uid, 'MedScan Rural Diagnostics',
   'Offline-first mobile screening tool for early anemia and eye health checks.',
   'Research-backed computer vision model designed for low-bandwidth village health camps. Looking for Research writers, ML engineers, and Flutter developers.',
   'IIIT Hyderabad', 'Dr. Priya Nair', 'priya.ai', null,
   array['AI / ML','Research'], array['App Dev','Research','Data'], 2, 4, 'Idea', '8 weeks', 'Research', 'public',
   '', '', ''),

  ('seed-p5', v_uid, 'Hackathon Squad Matcher',
   'One-click team formation board for Smart India Hackathon & college fests.',
   'Matches solo coders, designers, and presenters based on complementary skills, past repos, and timezone availability before registration deadlines.',
   'DTU Delhi', 'Grace Adeyemi', 'grace.ux', null,
   array['UI/UX','Product Mgmt'], array['Full Stack','Marketing','Community'], 3, 6, 'Prototype', '2 weeks', 'Hackathon', 'public',
   '', '', ''),

  ('seed-p6', v_uid, 'Campus Carpool Connect',
   'Verified ride sharing between hostel gates, metro stations, and airports.',
   'Students heading home on weekends can split cab fares safely with verified college peers. Includes route matching, SOS button, and live trip chat.',
   'VIT Vellore', 'Rohan Iyer', 'rohan.api', null,
   array['Backend','DevOps'], array['App Dev','Cybersecurity','UI/UX'], 2, 4, 'Building', '6 weeks', 'Project', 'public',
   '', '', ''),

  ('seed-p7', v_uid, 'GreenGrid IoT Hostel Saver',
   'Smart relay sensors to cut idle AC and fan electricity waste in hostels.',
   'ESP32 sensors publish room energy telemetry to a live dashboard. We need Hardware, IoT, and Cloud engineers to deploy our 10-room pilot.',
   'SRM Chennai', 'Vikram Rao', 'vikram.iot', null,
   array['Hardware','IoT'], array['Cloud','Data','Frontend'], 2, 5, 'Building', '6 weeks', 'Research', 'public',
   '', '', ''),

  ('seed-p8', v_uid, 'Placement Prep Tracker',
   'Shared Kanban board for DSA streaks, company drives, and alumni referrals.',
   'Tracks applications, mock interviews, and peer-verified interview experiences across placement seasons. Open to UI/UX, Backend, and Content Writing contributors.',
   'AKTU Lucknow', 'Ananya Verma', 'ananya.dev', null,
   array['Frontend','Content Writing'], array['Backend','Graphic Design','QA / Testing'], 1, 4, 'Idea', '4 weeks', 'Project', 'public',
   '', '', ''),

  ('seed-p9', v_uid, 'CampusReel Video Hub',
   'Short-form fest highlights, club trailers, and student startup pitch videos.',
   'Helping college clubs grow faster with templated reels, event editing workflows, and sponsor-ready analytics.',
   'Manipal University', 'Kabir Sethi', 'kabir.edits', null,
   array['Video Editing','Marketing'], array['App Dev','Graphic Design','Community'], 2, 4, 'Building', '5 weeks', 'Startup', 'public',
   '', '', ''),

  ('seed-p10', v_uid, 'ZeroTrust Campus Wi-Fi Audit',
   'Open-source security scanner for student lab networks and web apps.',
   'Building an educational cybersecurity toolkit for college CTF teams to test OWASP Top 10 flaws safely on local sandboxes.',
   'IIT Delhi', 'Aarav Khanna', 'aarav.sec', null,
   array['Cybersecurity','Backend'], array['Cloud','QA / Testing','Research'], 2, 4, 'Idea', '7 weeks', 'Research', 'college_only',
   '', '', ''),

  ('seed-p11', v_uid, 'ChainCert — Verified Club Certificates',
   'Tamper-proof QR verifiable event and hackathon certificates on-chain.',
   'Eliminates fake resumes with instant blockchain-backed badges issued directly by student clubs and fest organizers.',
   'BITS Pilani', 'Diya Menon', 'diya.web3', null,
   array['Blockchain','Full Stack'], array['Frontend','Business','Sales'], 2, 5, 'Building', '5 weeks', 'Startup', 'public',
   '', '', ''),

  ('seed-p12', v_uid, 'SIH 2026 Smart Waste Vision',
   'AI camera bin sorter detecting plastic, metal, and organic waste live.',
   'Preparing our Smart India Hackathon hardware + software prototype. Need Public Speaking pitch lead, Video Editing for demo, and AI / ML engineer.',
   'NIT Trichy', 'Meera Joshi', 'meera.pitch', null,
   array['Product Mgmt','Public Speaking'], array['AI / ML','Video Editing','Hardware'], 3, 6, 'Prototype', '2 weeks', 'Hackathon', 'public',
   '', '', '')
  on conflict (id) do nothing;

  -- 2. SEED 18 REALISTIC TASKS ACROSS PROJECTS (powers Dashboard + AI Voice Mentor!)
  insert into public.project_tasks (id, project_id, title, status, assignee_name, created_by) values
  ('seed-t1', 'seed-p1', 'Design interactive floor selector UI', 'done', 'Arjun Mehta', v_uid),
  ('seed-t2', 'seed-p1', 'Build live lab occupancy REST API', 'in_progress', 'Rohan Iyer', v_uid),
  ('seed-t3', 'seed-p1', 'Deploy Redis cache on cloud server', 'todo', 'Unassigned', v_uid),
  ('seed-t4', 'seed-p1', 'Add mobile pinch-to-zoom controls', 'done', 'Arjun Mehta', v_uid),

  ('seed-t5', 'seed-p2', 'Wire PDF upload & chunking pipeline', 'done', 'Kenji Mori', v_uid),
  ('seed-t6', 'seed-p2', 'Build flashcard quiz review screen', 'in_progress', v_name, v_uid),
  ('seed-t7', 'seed-p2', 'Improve RAG prompt citation accuracy', 'todo', 'Kenji Mori', v_uid),
  ('seed-t8', 'seed-p2', 'Record 60s beta demo walkthrough', 'todo', 'Kabir Sethi', v_uid),

  ('seed-t9', 'seed-p5', 'Finalize team card responsive grid', 'done', 'Grace Adeyemi', v_uid),
  ('seed-t10', 'seed-p5', 'Add SIH deadline countdown widget', 'in_progress', 'Grace Adeyemi', v_uid),
  ('seed-t11', 'seed-p5', 'Write hackathon launch announcement', 'todo', 'Ananya Verma', v_uid),

  ('seed-t12', 'seed-p8', 'Create DSA streak tracker schema', 'in_progress', v_name, v_uid),
  ('seed-t13', 'seed-p8', 'Collect 20 verified alumni interview notes', 'todo', 'Ananya Verma', v_uid),

  ('seed-t14', 'seed-p12', 'Train waste classifier on 5k images', 'done', 'Kenji Mori', v_uid),
  ('seed-t15', 'seed-p12', 'Assemble Raspberry Pi camera rig', 'done', 'Vikram Rao', v_uid),
  ('seed-t16', 'seed-p12', 'Practice 5-minute finals pitch deck', 'in_progress', 'Meera Joshi', v_uid),
  ('seed-t17', 'seed-p12', 'Edit demo video with live detections', 'todo', 'Kabir Sethi', v_uid),
  ('seed-t18', 'seed-p12', 'Submit final GitHub & PDF report', 'todo', 'Meera Joshi', v_uid)
  on conflict (id) do nothing;

  -- 3. SEED 10 PROJECT MILESTONES (if table exists)
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'project_milestones') then
    insert into public.project_milestones (id, project_id, title, due_date, completed, created_by) values
    ('seed-ms1', 'seed-p1', 'Interactive Map MVP', '2027-01-10', true, v_uid),
    ('seed-ms2', 'seed-p1', 'Live Occupancy Beta', '2027-01-24', false, v_uid),
    ('seed-ms3', 'seed-p1', 'Campus-Wide Launch', '2027-02-05', false, v_uid),
    ('seed-ms4', 'seed-p2', 'RAG Backend Complete', '2027-01-08', true, v_uid),
    ('seed-ms5', 'seed-p2', 'Public Beta Release', '2027-01-22', false, v_uid),
    ('seed-ms6', 'seed-p5', 'UI Design Sign-off', '2027-01-05', true, v_uid),
    ('seed-ms7', 'seed-p5', 'SIH Registration Live', '2027-01-18', false, v_uid),
    ('seed-ms8', 'seed-p12', 'Model Accuracy > 90%', '2027-01-09', true, v_uid),
    ('seed-ms9', 'seed-p12', 'Hardware Integration', '2027-01-15', true, v_uid),
    ('seed-ms10', 'seed-p12', 'Grand Finale Submission', '2027-01-20', false, v_uid)
    on conflict (id) do nothing;
  end if;

  -- 4. SEED 8 HACKATHONS & EVENTS (if table exists)
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'hackathons') then
    insert into public.hackathons (id, created_by, title, organizer, mode, location, prize_pool, deadline, max_team_size, description, register_url) values
    ('seed-h1', v_uid, 'Smart India Hackathon 2027', 'MoE Innovation Cell', 'Hybrid', 'Pan India', '₹1,00,000', '15 Feb', 6,
     'India''s biggest nationwide student innovation hackathon solving real government and industry problem statements.', 'https://sih.gov.in'),
    ('seed-h2', v_uid, 'HackCBS 8.0', 'SSCBS Delhi', 'In-Person', 'New Delhi', '₹2,50,000', '28 Jan', 4,
     '36-hour flagship student hackathon with AI, Web3, FinTech, and Open Innovation tracks.', 'https://hackcbs.tech'),
    ('seed-h3', v_uid, 'BuildWithAI Campus Sprint', 'GDG On Campus', 'Online', 'Remote', '', '18 Jan', 3,
     'Weekend virtual sprint focused on building useful Gemini and RAG apps for college life.', 'https://gdg.community.dev'),
    ('seed-h4', v_uid, 'HackNITR 6.0', 'NIT Rourkela', 'Hybrid', 'Odisha', '', '10 Feb', 4,
     'One of Eastern India''s largest student-run hackathons with swag, mentorship, and live demos.', 'https://hacknitr.com'),
    ('seed-h5', v_uid, 'Designathon UX Challenge', 'BITS Design Club', 'Online', 'Remote', '', '22 Jan', 3,
     '24-hour Figma & product-thinking sprint exclusively for UI/UX designers and frontend builders.', 'https://unstop.com/hackathons'),
    ('seed-h6', v_uid, 'FinTech Startup Weekend', 'IIT Bombay E-Cell', 'In-Person', 'Mumbai', '', '05 Feb', 5,
     'Pitch, validate, and build a working fintech MVP in 48 hours with startup founders and VCs.', 'https://www.ecell.in'),
    ('seed-h7', v_uid, 'CyberCTF & Security Jam', 'IIIT Hyderabad', 'Online', 'Remote', '', '30 Jan', 4,
     'Capture-the-Flag security competition covering web exploitation, crypto, and cloud hardening.', 'https://ctftime.org'),
    ('seed-h8', v_uid, 'GreenTech IoT Makeathon', 'VIT Vellore', 'In-Person', 'Vellore', '', '12 Feb', 4,
     'Hardware + software buildathon focused on solar, water, and hostel energy sustainability.', 'https://devfolio.co/hackathons')
    on conflict (id) do nothing;
  end if;

  -- 5. SEED 10 IDEA FEEDBACK COMMENTS (if table exists)
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'project_comments') then
    insert into public.project_comments (id, project_id, user_id, author_name, author_college, text) values
    ('seed-c1', 'seed-p1', v_uid, 'Rohan Iyer', 'VIT Vellore', 'Love this idea! Adding quiet-zone noise indicators would be super helpful during exams.'),
    ('seed-c2', 'seed-p1', v_uid, 'Grace Adeyemi', 'DTU Delhi', 'I can help polish the mobile floor-switcher bottom sheet in Figma!'),
    ('seed-c3', 'seed-p2', v_uid, 'Ananya Verma', 'AKTU Lucknow', 'Please support Hindi + English mixed lecture PDFs—huge demand from students.'),
    ('seed-c4', 'seed-p2', v_uid, 'Vikram Rao', 'SRM Chennai', 'Exporting generated flashcards straight to Anki format would be killer.'),
    ('seed-c5', 'seed-p3', v_uid, 'Kabir Sethi', 'Manipal University', 'Automatic split for group Swiggy/Zomato orders would make our hostel use this daily.'),
    ('seed-c6', 'seed-p4', v_uid, 'Kenji Mori', 'NIT Trichy', 'Have you benchmarked quantized TFLite latency on budget Android phones?'),
    ('seed-c7', 'seed-p5', v_uid, 'Arjun Mehta', 'IIT Bombay', 'Adding GitHub commit badges directly on cards will build instant trust.'),
    ('seed-c8', 'seed-p6', v_uid, 'Niamh Walsh', 'BITS Pilani', 'Restricting rides to verified college email domains is a great safety win.'),
    ('seed-c9', 'seed-p11', v_uid, 'Meera Joshi', 'NIT Trichy', 'Our fest club would genuinely pilot this for 800+ certificates next semester!'),
    ('seed-c10', 'seed-p12', v_uid, 'Aarav Khanna', 'IIT Delhi', 'Strong SIH problem statement—show a live confusion matrix in your pitch deck.')
    on conflict (id) do nothing;
  end if;

  -- 6. SEED 10 COMMUNITY FORUM POSTS (if table exists)
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'community_posts') then
    insert into public.community_posts (id, user_id, author_name, author_college, author_role, topic, title, body) values
    ('seed-f1', v_uid, 'Arjun Mehta', 'IIT Bombay', 'Senior', 'Resource', 'Best free hosting stack for student hackathon MVPs in 2027',
     'Vercel (frontend) + Supabase (Auth, Postgres, Realtime, Storage) + Render/Railway (Python workers). Zero credit card needed and deploys in under 5 minutes!'),
    ('seed-f2', v_uid, 'Kenji Mori', 'NIT Trichy', 'Student', 'Doubt', 'How do you handle cold starts on FastAPI ML backends?',
     'Our RAG demo sleeps after 15 min on free tier right before judge evaluations. Any lightweight keep-alive or serverless GPU tips?'),
    ('seed-f3', v_uid, 'Grace Adeyemi', 'DTU Delhi', 'Mentor', 'Career', '5 UI/UX mistakes that cost teams hackathon finals',
     '1. Cluttered landing page\n2. Tiny unreadable fonts on mobile\n3. Missing loading/empty states\n4. No clear 1-line problem statement\n5. Broken demo link!'),
    ('seed-f4', v_uid, 'Rohan Iyer', 'VIT Vellore', 'Alumni', 'Showcase', 'We just hit 500 weekly hostel users on MessMate!',
     'Started as a 36-hour weekend build with 2 friends from different colleges. Happy to answer any questions about scaling student apps.'),
    ('seed-f5', v_uid, 'Meera Joshi', 'NIT Trichy', 'Student', 'Hackathon', 'Looking for 1 Video Editor & 1 AI Engineer for SIH finals',
     'Our hardware prototype is already working. Need someone who can cut a crisp 90-second demo video and tighten our YOLOv8 accuracy.'),
    ('seed-f6', v_uid, 'Aarav Khanna', 'IIT Delhi', 'Senior', 'Resource', 'Free Supabase RLS checklist so hackers don''t scrape your user emails',
     'Always revoke anon SELECT on profiles, verify sender_id = auth.uid() on message edits, and add a strict Content-Security-Policy in vercel.json.'),
    ('seed-f7', v_uid, 'Ananya Verma', 'AKTU Lucknow', 'Student', 'General', 'What is the best first full-stack project for 2nd-year resume?',
     'Skip generic todo apps. Build something your own campus actually uses—mess feedback, PYQ finder, event check-in, or carpool app!'),
    ('seed-f8', v_uid, 'Vikram Rao', 'SRM Chennai', 'Student', 'Doubt', 'ESP32 vs Raspberry Pi Pico W for hostel IoT energy monitoring?',
     'Need reliable Wi-Fi reconnect and MQTT telemetry under ₹500/node. Which board has worked better in campus networks?'),
    ('seed-f9', v_uid, 'Kabir Sethi', 'Manipal University', 'Student', 'Showcase', '60-second pitch deck template that won 3 national hackathons',
     'Problem (10s) → Live Demo (25s) → Architecture (10s) → Real Users/Impact (10s) → Roadmap (5s). Judges remember live demos, not slides!'),
    ('seed-f10', v_uid, 'Diya Menon', 'BITS Pilani', 'Student', 'Career', 'How to land cross-college remote internships before 3rd year',
     'Ship 2 real live URLs, contribute to 1 open-source repo, and share short build-in-public demos on LinkedIn and GitHub.')
    on conflict (id) do nothing;
  end if;
end $$;

-- ============================================================================
-- CLEANUP (Run ONLY when you want to remove all seeded test data before launch)
-- ============================================================================
-- delete from public.project_comments where id like 'seed-%';
-- delete from public.project_milestones where id like 'seed-%';
-- delete from public.project_tasks where id like 'seed-%';
-- delete from public.community_posts where id like 'seed-%';
-- delete from public.hackathons where id like 'seed-%';
-- delete from public.projects where id like 'seed-%';
