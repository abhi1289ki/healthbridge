-- ============================================================================
-- HealthBridge — Fictional Demo Seed Data (Public Directory Entities)
-- IMPORTANT: All hospitals, doctors, and figures below are completely fictional.
-- Run after 001_initial_schema.sql.
-- ============================================================================

insert into public.hospitals (
  id, name, location, city, address, phone, email, description,
  rating, review_count, facilities, specialties, emergency_available,
  established_year, beds_count, is_verified, image_url
) values
  (
    '11111111-1111-4111-8111-111111111101',
    'Crestview Metro Medical Center',
    'Central Business District',
    'Metro City',
    '420 Meridian Avenue, Metro City 500001 (Fictional)',
    '+1 (555) 201-4400',
    'care@crestviewmetro.example',
    'Fictional flagship multi-specialty hospital featuring advanced cardiac care, 24/7 trauma emergency, digital diagnostics, and seamless OP token coordination.',
    4.80, 3,
    array['24/7 Emergency', 'ICU & CCU', 'MRI & CT Scan', 'Digital Lab', 'Pharmacy', 'Ambulance Fleet', 'Cashless Insurance'],
    array['Cardiology', 'Neurology', 'General Medicine', 'Orthopedics', 'Pediatrics'],
    true, 2004, 420, true, '/images/hero-healthcare.jpg'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Harborline Women & Children Hospital',
    'Marina Promenade',
    'Harbor Bay',
    '18 Bayside Terrace, Harbor Bay 500012 (Fictional)',
    '+1 (555) 202-8810',
    'hello@harborlinehealth.example',
    'Fictional dedicated family healthcare campus known for gentle pediatric care, maternal wellness, neonatal support, and modern outpatient suites.',
    4.70, 2,
    array['NICU', '24/7 Emergency', 'Vaccination Center', 'Ultrasound 4D', 'Pharmacy', 'Family Suites'],
    array['Pediatrics', 'Gynecology', 'Dermatology', 'General Medicine'],
    true, 2012, 180, true, '/images/hospital-card.jpg'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Oakridge Specialty & Ortho Institute',
    'University Hills',
    'Oakridge',
    '89 Summit Parkway, Oakridge 500024 (Fictional)',
    '+1 (555) 203-7745',
    'desk@oakridgeinstitute.example',
    'Fictional center of excellence specializing in sports medicine, joint care, neurology, rehabilitation therapy, and minimally invasive ENT procedures.',
    4.60, 1,
    array['Physiotherapy Wing', 'Digital X-Ray', 'Arthroscopy Suite', 'Pharmacy', 'Rehab Gym', 'Parking'],
    array['Orthopedics', 'Neurology', 'ENT', 'Dermatology'],
    false, 2009, 210, true, '/images/hospital-card.jpg'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Riverview Community Care Hospital',
    'East Riverfront',
    'Riverview',
    '312 Canal Road, Riverview 500038 (Fictional)',
    '+1 (555) 204-3390',
    'support@riverviewcare.example',
    'Fictional accessible community hospital offering preventive screenings, internal medicine, cardiac diagnostics, and affordable outpatient clinics.',
    4.50, 1,
    array['24/7 Emergency', 'Preventive Health Desk', 'Blood Bank', 'Pharmacy', 'Diagnostic Lab'],
    array['General Medicine', 'Cardiology', 'ENT', 'Gynecology'],
    true, 2016, 150, true, '/images/hero-healthcare.jpg'
  )
on conflict (id) do nothing;

insert into public.doctors (
  id, hospital_id, full_name, qualifications, specialization, experience_years,
  consultation_fee, bio, availability_days, time_slots, rating, languages,
  is_available, license_number
) values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'Dr. Aarav Mehta (Demo)',
    'MD, DM (Cardiology)',
    'Cardiology',
    14,
    800,
    'Fictional senior interventional cardiologist focusing on preventive heart health, hypertension management, and non-invasive cardiac diagnostics.',
    array['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    array['09:00 AM', '10:00 AM', '11:30 AM', '02:00 PM', '04:00 PM'],
    4.90,
    array['English', 'Hindi'],
    true,
    'DEMO-CARD-1042'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    'Dr. Maya Lin (Demo)',
    'MBBS, MD (Neurology)',
    'Neurology',
    11,
    900,
    'Fictional neurologist specializing in migraine management, sleep wellness, neuropathy evaluations, and evidence-based preventive neurology.',
    array['Mon', 'Wed', 'Fri'],
    array['09:30 AM', '11:00 AM', '01:30 PM', '03:30 PM'],
    4.80,
    array['English', 'Mandarin'],
    true,
    'DEMO-NEUR-2088'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111102',
    'Dr. Elena Alvarez (Demo)',
    'MBBS, MD (Pediatrics)',
    'Pediatrics',
    9,
    600,
    'Fictional pediatrician dedicated to child immunization, developmental milestones, respiratory care, and reassuring parent guidance.',
    array['Mon', 'Tue', 'Thu', 'Fri', 'Sat'],
    array['09:00 AM', '10:30 AM', '12:00 PM', '03:00 PM', '05:00 PM'],
    4.90,
    array['English', 'Spanish'],
    true,
    'DEMO-PEDI-3105'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111102',
    'Dr. Priya Nair (Demo)',
    'MBBS, MS (OB-GYN)',
    'Gynecology',
    13,
    750,
    'Fictional women''s health specialist focused on prenatal counseling, preventive screenings, hormonal health, and holistic outpatient care.',
    array['Tue', 'Wed', 'Thu', 'Sat'],
    array['10:00 AM', '11:30 AM', '02:30 PM', '04:30 PM'],
    4.75,
    array['English', 'Malayalam', 'Hindi'],
    true,
    'DEMO-GYN-4410'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111103',
    'Dr. Marcus Bennett (Demo)',
    'MBBS, MS (Orthopedics)',
    'Orthopedics',
    16,
    850,
    'Fictional orthopedic surgeon experienced in sports injuries, joint mobility preservation, posture ergonomics, and guided rehabilitation.',
    array['Mon', 'Tue', 'Thu', 'Fri'],
    array['08:30 AM', '10:00 AM', '12:00 PM', '03:00 PM'],
    4.70,
    array['English'],
    true,
    'DEMO-ORTH-5192'
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111103',
    'Dr. Sofia Patel (Demo)',
    'MBBS, MD (Dermatology)',
    'Dermatology',
    8,
    650,
    'Fictional dermatologist providing evidence-based care for eczema, acne, allergy rashes, scalp health, and preventive skin checks.',
    array['Tue', 'Wed', 'Fri', 'Sat'],
    array['10:00 AM', '11:00 AM', '02:00 PM', '04:00 PM', '05:30 PM'],
    4.85,
    array['English', 'Gujarati'],
    true,
    'DEMO-DERM-6201'
  ),
  (
    '22222222-2222-4222-8222-222222222207',
    '11111111-1111-4111-8111-111111111104',
    'Dr. Samuel Okafor (Demo)',
    'MBBS, MD (Internal Medicine)',
    'General Medicine',
    12,
    500,
    'Fictional internal medicine physician supporting diabetes wellness, seasonal fever evaluation, annual checkups, and chronic care plans.',
    array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    array['09:00 AM', '10:00 AM', '11:00 AM', '01:00 PM', '03:00 PM', '05:00 PM'],
    4.65,
    array['English'],
    true,
    'DEMO-GEN-7018'
  ),
  (
    '22222222-2222-4222-8222-222222222208',
    '11111111-1111-4111-8111-111111111104',
    'Dr. Hannah Brooks (Demo)',
    'MBBS, MS (ENT)',
    'ENT',
    7,
    550,
    'Fictional ENT specialist focusing on sinusitis, allergic rhinitis, hearing assessments, and throat wellness for adults and children.',
    array['Mon', 'Wed', 'Thu', 'Sat'],
    array['09:30 AM', '11:00 AM', '02:30 PM', '04:30 PM'],
    4.60,
    array['English'],
    true,
    'DEMO-ENT-8834'
  )
on conflict (id) do nothing;

-- ============================================================================
-- Hospital Departments & Doctor_Hospitals Many-to-Many Affiliations
-- ============================================================================
update public.hospitals set departments = array['Heart & Vascular Institute', 'Neurosciences Center', 'Internal Medicine Wing', 'Emergency & Trauma', 'Orthopedics & Joint Care']
  where id = '11111111-1111-4111-8111-111111111101';
update public.hospitals set departments = array['Pediatric Care & NICU', 'Maternal & Women Health', 'Family Dermatology Clinic', 'Preventive Immunization']
  where id = '11111111-1111-4111-8111-111111111102';
update public.hospitals set departments = array['Sports Medicine & Arthroscopy', 'Joint Replacement Unit', 'Spine & Neuro Rehab', 'Skin & Allergy Care', 'ENT & Sinus Clinic']
  where id = '11111111-1111-4111-8111-111111111103';
update public.hospitals set departments = array['Primary & Internal Medicine', 'Community Heart Clinic', 'ENT Outpatient Unit', 'Women Wellness Desk']
  where id = '11111111-1111-4111-8111-111111111104';

insert into public.doctor_hospitals (
  doctor_id, hospital_id, department, consultation_fee,
  availability_days, time_slots, is_primary, is_available
) values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Heart & Vascular Institute', 800, array['Mon','Tue','Wed','Thu','Fri'], array['09:00 AM','10:00 AM','11:30 AM','02:00 PM','04:00 PM'], true, true),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Community Heart Clinic', 650, array['Sat'], array['09:30 AM','11:00 AM','12:30 PM'], false, true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Neurosciences Center', 900, array['Mon','Wed','Fri'], array['09:30 AM','11:00 AM','01:30 PM','03:30 PM'], true, true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103', 'Spine & Neuro Rehab', 850, array['Tue','Thu'], array['10:00 AM','12:00 PM','03:00 PM'], false, true),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Pediatric Care & NICU', 600, array['Mon','Tue','Thu','Fri','Sat'], array['09:00 AM','10:30 AM','12:00 PM','03:00 PM','05:00 PM'], true, true),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', 'Internal Medicine Wing', 650, array['Wed'], array['10:00 AM','11:30 AM','02:30 PM'], false, true),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102', 'Maternal & Women Health', 750, array['Tue','Wed','Thu','Sat'], array['10:00 AM','11:30 AM','02:30 PM','04:30 PM'], true, true),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111104', 'Women Wellness Desk', 650, array['Mon','Fri'], array['11:00 AM','01:00 PM','03:30 PM'], false, true),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111103', 'Sports Medicine & Arthroscopy', 850, array['Mon','Tue','Thu','Fri'], array['08:30 AM','10:00 AM','12:00 PM','03:00 PM'], true, true),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111101', 'Orthopedics & Joint Care', 900, array['Wed','Sat'], array['10:00 AM','11:30 AM','02:00 PM'], false, true),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111103', 'Skin & Allergy Care', 650, array['Tue','Wed','Fri','Sat'], array['10:00 AM','11:00 AM','02:00 PM','04:00 PM','05:30 PM'], true, true),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102', 'Family Dermatology Clinic', 600, array['Mon','Thu'], array['09:30 AM','11:30 AM','03:00 PM'], false, true),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111104', 'Primary & Internal Medicine', 500, array['Mon','Tue','Wed','Thu','Fri','Sat'], array['09:00 AM','10:00 AM','11:00 AM','01:00 PM','03:00 PM','05:00 PM'], true, true),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111104', 'ENT Outpatient Unit', 550, array['Mon','Wed','Thu','Sat'], array['09:30 AM','11:00 AM','02:30 PM','04:30 PM'], true, true),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111103', 'ENT & Sinus Clinic', 600, array['Tue','Fri'], array['10:30 AM','01:30 PM','04:00 PM'], false, false)
on conflict (doctor_id, hospital_id) do nothing;
