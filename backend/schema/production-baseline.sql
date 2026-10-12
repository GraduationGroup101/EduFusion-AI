-- Schema-only October10 verified snapshot; no rows, ownership, ACLs or sequence values.
-- EMPTY databases only, through the guarded bootstrap command.
CREATE TABLE public.academic_clocks (
    id bigint NOT NULL,
    course_presentation_id bigint NOT NULL,
    current_day integer DEFAULT 0 NOT NULL,
    max_day integer NOT NULL,
    is_running boolean DEFAULT false NOT NULL,
    speed_minutes_per_day integer DEFAULT 5 NOT NULL,
    last_tick_at timestamp without time zone,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT academic_clocks_check CHECK ((current_day <= max_day)),
    CONSTRAINT academic_clocks_current_day_check CHECK ((current_day >= 0)),
    CONSTRAINT academic_clocks_max_day_check CHECK ((max_day > 0))
);




CREATE SEQUENCE public.academic_clocks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.academic_clocks_id_seq OWNED BY public.academic_clocks.id;



CREATE TABLE public.admin_actions (
    id bigint NOT NULL,
    admin_user_id bigint,
    action_type character varying(100) NOT NULL,
    target_table character varying(100),
    target_id character varying(100),
    details jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);




CREATE SEQUENCE public.admin_actions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.admin_actions_id_seq OWNED BY public.admin_actions.id;



CREATE TABLE public.app_users (
    id bigint NOT NULL,
    username character varying(100) NOT NULL,
    password_hash text NOT NULL,
    role character varying(20) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT app_users_role_check CHECK (((role)::text = ANY (ARRAY[('student'::character varying)::text, ('admin'::character varying)::text, ('advisor'::character varying)::text])))
);




CREATE SEQUENCE public.app_users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.app_users_id_seq OWNED BY public.app_users.id;



CREATE TABLE public.assessments (
    id_assessment integer NOT NULL,
    course_presentation_id bigint NOT NULL,
    assessment_type character varying(20) NOT NULL,
    date integer,
    weight numeric(6,2)
);




CREATE TABLE public.chat_sessions (
    session_id character varying(150) NOT NULL,
    user_id bigint,
    id_student integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp without time zone
);




CREATE TABLE public.course_presentations (
    id bigint NOT NULL,
    code_module character varying(10) NOT NULL,
    code_presentation character varying(10) NOT NULL,
    module_presentation_length integer NOT NULL,
    CONSTRAINT course_presentations_module_presentation_length_check CHECK ((module_presentation_length > 0))
);




CREATE SEQUENCE public.course_presentations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.course_presentations_id_seq OWNED BY public.course_presentations.id;



CREATE TABLE public.demo_enrollments (
    enrollment_id bigint,
    id_student integer,
    course_presentation_id bigint
);




CREATE TABLE public.edufusion_chat_history (
    owner_key text NOT NULL,
    session_id text NOT NULL,
    messages jsonb DEFAULT '[]'::jsonb NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.edufusion_clock_commands (
    owner_key text NOT NULL,
    request_key text NOT NULL,
    command jsonb NOT NULL,
    result jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.edufusion_lecture_jobs (
    owner_key text NOT NULL,
    job_id text NOT NULL,
    job jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.edufusion_lecture_quizzes (
    id uuid NOT NULL,
    owner_key text NOT NULL,
    job_id text NOT NULL,
    language text NOT NULL,
    questions jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.edufusion_lecture_transcripts (
    job_id text NOT NULL,
    kind text NOT NULL,
    video_id text,
    title text,
    content text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    language text,
    mode text,
    detected_language text,
    format_version text,
    youtube_url text,
    CONSTRAINT edufusion_lecture_transcripts_kind_check CHECK ((kind = ANY (ARRAY['raw'::text, 'cleaned'::text])))
);




CREATE TABLE public.edufusion_oral_exam_sessions (
    id uuid NOT NULL,
    owner_key text NOT NULL,
    id_student integer,
    user_id integer,
    request_key text NOT NULL,
    source jsonb NOT NULL,
    material_title text NOT NULL,
    context jsonb NOT NULL,
    language text NOT NULL,
    status text DEFAULT 'ready'::text NOT NULL,
    started_at timestamp with time zone,
    expires_at timestamp with time zone,
    ended_at timestamp with time zone,
    termination_reason text,
    evaluation jsonb,
    evaluation_status text DEFAULT 'pending'::text NOT NULL,
    lease_token uuid,
    lease_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    lease_client_id uuid,
    evaluation_attempts integer DEFAULT 0 NOT NULL,
    evaluation_error text,
    lease_client_attempt integer,
    core_evaluation jsonb,
    technical_interruptions jsonb DEFAULT '[]'::jsonb NOT NULL,
    feedback_token uuid,
    feedback_until timestamp with time zone,
    CONSTRAINT edufusion_oral_exam_sessions_check CHECK (((id_student IS NULL) <> (user_id IS NULL))),
    CONSTRAINT edufusion_oral_exam_sessions_check1 CHECK ((owner_key =
CASE
    WHEN (id_student IS NOT NULL) THEN ('student:'::text || id_student)
    ELSE ('user:'::text || user_id)
END)),
    CONSTRAINT edufusion_oral_exam_sessions_check2 CHECK ((((started_at IS NULL) AND (expires_at IS NULL)) OR (expires_at = (started_at + '00:10:00'::interval)))),
    CONSTRAINT edufusion_oral_exam_sessions_check3 CHECK (((status <> 'active'::text) OR ((started_at IS NOT NULL) AND (ended_at IS NULL)))),
    CONSTRAINT edufusion_oral_exam_sessions_check4 CHECK (((ended_at IS NULL) OR (started_at IS NULL) OR ((ended_at >= started_at) AND (ended_at <= expires_at)))),
    CONSTRAINT edufusion_oral_exam_sessions_evaluation_status_check CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text]))),
    CONSTRAINT edufusion_oral_exam_sessions_language_check CHECK ((language = ANY (ARRAY['en'::text, 'ar'::text]))),
    CONSTRAINT edufusion_oral_exam_sessions_status_check CHECK ((status = ANY (ARRAY['ready'::text, 'active'::text, 'completed'::text, 'timed_out'::text, 'aborted'::text, 'failed'::text])))
);




CREATE TABLE public.edufusion_oral_exam_turns (
    id uuid NOT NULL,
    session_id uuid NOT NULL,
    sequence integer NOT NULL,
    question text NOT NULL,
    concept text NOT NULL,
    question_type text NOT NULL,
    difficulty text NOT NULL,
    citations jsonb NOT NULL,
    transcript text,
    assessment jsonb,
    follow_up_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    answered_at timestamp with time zone,
    exchanges jsonb DEFAULT '[]'::jsonb NOT NULL,
    category text,
    concept_key text,
    parent_sequence integer,
    transition text,
    grading_criteria jsonb,
    CONSTRAINT edufusion_oral_exam_turns_category_check CHECK ((category = ANY (ARRAY['core'::text, 'follow_up'::text, 'bonus'::text]))),
    CONSTRAINT edufusion_oral_exam_turns_difficulty_check CHECK ((difficulty = ANY (ARRAY['foundation'::text, 'application'::text, 'analysis'::text]))),
    CONSTRAINT edufusion_oral_exam_turns_question_type_check CHECK ((question_type = ANY (ARRAY['initial'::text, 'next_topic'::text, 'follow_up'::text, 'bonus'::text]))),
    CONSTRAINT edufusion_oral_exam_turns_sequence_check CHECK ((sequence > 0)),
    CONSTRAINT oral_exam_grading_criteria_array CHECK (((grading_criteria IS NULL) OR (jsonb_typeof(grading_criteria) = 'array'::text)))
);




CREATE TABLE public.edufusion_scenario_applications (
    revision uuid NOT NULL,
    id_student integer NOT NULL,
    enrollment_id integer NOT NULL,
    applied_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    before_data jsonb NOT NULL,
    scenario jsonb NOT NULL
);




CREATE TABLE public.edufusion_schema_migrations (
    name text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.edufusion_student_scenarios (
    id_student integer NOT NULL,
    enrollment_id integer NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.enrollments (
    id bigint NOT NULL,
    id_student integer NOT NULL,
    course_presentation_id bigint NOT NULL,
    gender character varying(5),
    region character varying(100),
    highest_education character varying(100),
    imd_band character varying(50),
    age_band character varying(50),
    num_of_prev_attempts integer,
    studied_credits integer,
    disability character varying(5),
    final_result character varying(30),
    date_registration integer,
    date_unregistration integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);




CREATE SEQUENCE public.enrollments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.enrollments_id_seq OWNED BY public.enrollments.id;



CREATE TABLE public.students (
    id_student integer NOT NULL,
    user_id bigint,
    student_name character varying(150),
    email character varying(150),
    pin_hash text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    pin_format text DEFAULT 'legacy'::text NOT NULL
);




CREATE VIEW public.prediction_base_view AS
 SELECT e.id AS enrollment_id,
    s.id_student,
    cp.code_module,
    cp.code_presentation,
    cp.module_presentation_length AS course_length,
    e.gender,
    e.disability,
    e.age_band,
    e.highest_education,
    e.imd_band,
    e.num_of_prev_attempts,
    e.studied_credits,
    count(a.id_assessment) AS module_total_assessments
   FROM (((public.enrollments e
     JOIN public.students s ON ((s.id_student = e.id_student)))
     JOIN public.course_presentations cp ON ((cp.id = e.course_presentation_id)))
     LEFT JOIN public.assessments a ON ((a.course_presentation_id = cp.id)))
  GROUP BY e.id, s.id_student, cp.code_module, cp.code_presentation, cp.module_presentation_length, e.gender, e.disability, e.age_band, e.highest_education, e.imd_band, e.num_of_prev_attempts, e.studied_credits;




CREATE TABLE public.predictions (
    id bigint NOT NULL,
    enrollment_id bigint NOT NULL,
    day_of_course integer NOT NULL,
    risk_probability numeric(6,4) NOT NULL,
    risk_level character varying(20) NOT NULL,
    at_risk boolean NOT NULL,
    threshold_used numeric(6,4) NOT NULL,
    recommended_action text,
    explanation jsonb,
    model_confidence jsonb,
    data_completeness jsonb,
    source character varying(30) DEFAULT 'model'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT predictions_risk_level_check CHECK (((risk_level)::text = ANY (ARRAY[('LOW'::character varying)::text, ('MEDIUM'::character varying)::text, ('HIGH'::character varying)::text])))
);




CREATE SEQUENCE public.predictions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.predictions_id_seq OWNED BY public.predictions.id;



CREATE TABLE public.student_assessments (
    id bigint NOT NULL,
    enrollment_id bigint NOT NULL,
    id_assessment integer NOT NULL,
    date_submitted integer NOT NULL,
    is_banked boolean DEFAULT false,
    score numeric(5,2),
    CONSTRAINT student_assessments_score_check CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))
);




CREATE SEQUENCE public.student_assessments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.student_assessments_id_seq OWNED BY public.student_assessments.id;



CREATE TABLE public.student_vle_events (
    id bigint NOT NULL,
    enrollment_id bigint NOT NULL,
    id_site integer NOT NULL,
    date integer NOT NULL,
    sum_click integer NOT NULL,
    CONSTRAINT student_vle_events_sum_click_check CHECK ((sum_click >= 0))
);




CREATE SEQUENCE public.student_vle_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;




ALTER SEQUENCE public.student_vle_events_id_seq OWNED BY public.student_vle_events.id;



CREATE TABLE public.system_settings (
    key character varying(100) NOT NULL,
    value text NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);




CREATE TABLE public.vle_sites (
    id_site integer NOT NULL,
    course_presentation_id bigint NOT NULL,
    activity_type character varying(100) NOT NULL,
    week_from integer,
    week_to integer
);




ALTER TABLE ONLY public.academic_clocks ALTER COLUMN id SET DEFAULT nextval('public.academic_clocks_id_seq'::regclass);



ALTER TABLE ONLY public.admin_actions ALTER COLUMN id SET DEFAULT nextval('public.admin_actions_id_seq'::regclass);



ALTER TABLE ONLY public.app_users ALTER COLUMN id SET DEFAULT nextval('public.app_users_id_seq'::regclass);



ALTER TABLE ONLY public.course_presentations ALTER COLUMN id SET DEFAULT nextval('public.course_presentations_id_seq'::regclass);



ALTER TABLE ONLY public.enrollments ALTER COLUMN id SET DEFAULT nextval('public.enrollments_id_seq'::regclass);



ALTER TABLE ONLY public.predictions ALTER COLUMN id SET DEFAULT nextval('public.predictions_id_seq'::regclass);



ALTER TABLE ONLY public.student_assessments ALTER COLUMN id SET DEFAULT nextval('public.student_assessments_id_seq'::regclass);



ALTER TABLE ONLY public.student_vle_events ALTER COLUMN id SET DEFAULT nextval('public.student_vle_events_id_seq'::regclass);



ALTER TABLE ONLY public.academic_clocks
    ADD CONSTRAINT academic_clocks_course_presentation_id_key UNIQUE (course_presentation_id);



ALTER TABLE ONLY public.academic_clocks
    ADD CONSTRAINT academic_clocks_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.admin_actions
    ADD CONSTRAINT admin_actions_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_username_key UNIQUE (username);



ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_pkey PRIMARY KEY (id_assessment);



ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_pkey PRIMARY KEY (session_id);



ALTER TABLE ONLY public.course_presentations
    ADD CONSTRAINT course_presentations_code_module_code_presentation_key UNIQUE (code_module, code_presentation);



ALTER TABLE ONLY public.course_presentations
    ADD CONSTRAINT course_presentations_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.edufusion_chat_history
    ADD CONSTRAINT edufusion_chat_history_pkey PRIMARY KEY (owner_key, session_id);



ALTER TABLE ONLY public.edufusion_clock_commands
    ADD CONSTRAINT edufusion_clock_commands_pkey PRIMARY KEY (owner_key, request_key);



ALTER TABLE ONLY public.edufusion_lecture_jobs
    ADD CONSTRAINT edufusion_lecture_jobs_pkey PRIMARY KEY (owner_key, job_id);



ALTER TABLE ONLY public.edufusion_lecture_quizzes
    ADD CONSTRAINT edufusion_lecture_quizzes_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.edufusion_lecture_transcripts
    ADD CONSTRAINT edufusion_lecture_transcripts_pkey PRIMARY KEY (job_id, kind);



ALTER TABLE ONLY public.edufusion_oral_exam_sessions
    ADD CONSTRAINT edufusion_oral_exam_sessions_owner_key_request_key_key UNIQUE (owner_key, request_key);



ALTER TABLE ONLY public.edufusion_oral_exam_sessions
    ADD CONSTRAINT edufusion_oral_exam_sessions_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.edufusion_oral_exam_turns
    ADD CONSTRAINT edufusion_oral_exam_turns_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.edufusion_oral_exam_turns
    ADD CONSTRAINT edufusion_oral_exam_turns_session_id_sequence_key UNIQUE (session_id, sequence);



ALTER TABLE ONLY public.edufusion_scenario_applications
    ADD CONSTRAINT edufusion_scenario_applications_pkey PRIMARY KEY (revision);



ALTER TABLE ONLY public.edufusion_schema_migrations
    ADD CONSTRAINT edufusion_schema_migrations_pkey PRIMARY KEY (name);



ALTER TABLE ONLY public.edufusion_student_scenarios
    ADD CONSTRAINT edufusion_student_scenarios_pkey PRIMARY KEY (id_student, enrollment_id);



ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_id_student_course_presentation_id_key UNIQUE (id_student, course_presentation_id);



ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_enrollment_id_day_of_course_key UNIQUE (enrollment_id, day_of_course);



ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.student_assessments
    ADD CONSTRAINT student_assessments_enrollment_id_id_assessment_key UNIQUE (enrollment_id, id_assessment);



ALTER TABLE ONLY public.student_assessments
    ADD CONSTRAINT student_assessments_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.student_vle_events
    ADD CONSTRAINT student_vle_events_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id_student);



ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_user_id_key UNIQUE (user_id);



ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (key);



ALTER TABLE ONLY public.vle_sites
    ADD CONSTRAINT vle_sites_pkey PRIMARY KEY (id_site);



CREATE INDEX edufusion_assessments_enrollment_day_idx ON public.student_assessments USING btree (enrollment_id, date_submitted);



CREATE INDEX edufusion_chat_expiry_idx ON public.edufusion_chat_history USING btree (expires_at);



CREATE INDEX edufusion_enrollments_student_idx ON public.enrollments USING btree (id_student);



CREATE INDEX edufusion_lecture_jobs_job_idx ON public.edufusion_lecture_jobs USING btree (job_id);



CREATE INDEX edufusion_lecture_jobs_saved_idx ON public.edufusion_lecture_jobs USING btree (created_at DESC);



CREATE INDEX edufusion_lecture_quizzes_owner_idx ON public.edufusion_lecture_quizzes USING btree (owner_key, job_id, created_at DESC);



CREATE INDEX edufusion_lecture_transcripts_reuse_idx ON public.edufusion_lecture_transcripts USING btree (video_id, format_version, mode, updated_at DESC);



CREATE INDEX edufusion_lecture_transcripts_video_idx ON public.edufusion_lecture_transcripts USING btree (video_id, updated_at DESC);



CREATE INDEX edufusion_oral_exam_expiry ON public.edufusion_oral_exam_sessions USING btree (expires_at) WHERE (status = 'active'::text);



CREATE UNIQUE INDEX edufusion_oral_exam_one_active ON public.edufusion_oral_exam_sessions USING btree (owner_key) WHERE (status = 'active'::text);



CREATE INDEX edufusion_oral_exam_owner ON public.edufusion_oral_exam_sessions USING btree (owner_key, created_at DESC);



CREATE INDEX edufusion_predictions_current_idx ON public.predictions USING btree (enrollment_id, day_of_course, created_at DESC);



CREATE INDEX edufusion_vle_enrollment_day_idx ON public.student_vle_events USING btree (enrollment_id, date);



CREATE INDEX idx_predictions_enrollment_day ON public.predictions USING btree (enrollment_id, day_of_course DESC);



CREATE INDEX idx_student_assessments_enrollment_day ON public.student_assessments USING btree (enrollment_id, date_submitted);



CREATE INDEX idx_student_vle_enrollment_day ON public.student_vle_events USING btree (enrollment_id, date);



CREATE INDEX idx_student_vle_site ON public.student_vle_events USING btree (id_site);



ALTER TABLE ONLY public.academic_clocks
    ADD CONSTRAINT academic_clocks_course_presentation_id_fkey FOREIGN KEY (course_presentation_id) REFERENCES public.course_presentations(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.admin_actions
    ADD CONSTRAINT admin_actions_admin_user_id_fkey FOREIGN KEY (admin_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;



ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_course_presentation_id_fkey FOREIGN KEY (course_presentation_id) REFERENCES public.course_presentations(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_id_student_fkey FOREIGN KEY (id_student) REFERENCES public.students(id_student) ON DELETE CASCADE;



ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.edufusion_oral_exam_sessions
    ADD CONSTRAINT edufusion_oral_exam_sessions_id_student_fkey FOREIGN KEY (id_student) REFERENCES public.students(id_student) ON DELETE CASCADE;



ALTER TABLE ONLY public.edufusion_oral_exam_sessions
    ADD CONSTRAINT edufusion_oral_exam_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.edufusion_oral_exam_turns
    ADD CONSTRAINT edufusion_oral_exam_turns_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.edufusion_oral_exam_sessions(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.edufusion_scenario_applications
    ADD CONSTRAINT edufusion_scenario_applications_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id);



ALTER TABLE ONLY public.edufusion_scenario_applications
    ADD CONSTRAINT edufusion_scenario_applications_id_student_fkey FOREIGN KEY (id_student) REFERENCES public.students(id_student);



ALTER TABLE ONLY public.edufusion_student_scenarios
    ADD CONSTRAINT edufusion_student_scenarios_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.edufusion_student_scenarios
    ADD CONSTRAINT edufusion_student_scenarios_id_student_fkey FOREIGN KEY (id_student) REFERENCES public.students(id_student) ON DELETE CASCADE;



ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_course_presentation_id_fkey FOREIGN KEY (course_presentation_id) REFERENCES public.course_presentations(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_id_student_fkey FOREIGN KEY (id_student) REFERENCES public.students(id_student) ON DELETE CASCADE;



ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.student_assessments
    ADD CONSTRAINT student_assessments_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.student_assessments
    ADD CONSTRAINT student_assessments_id_assessment_fkey FOREIGN KEY (id_assessment) REFERENCES public.assessments(id_assessment) ON DELETE CASCADE;



ALTER TABLE ONLY public.student_vle_events
    ADD CONSTRAINT student_vle_events_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.student_vle_events
    ADD CONSTRAINT student_vle_events_id_site_fkey FOREIGN KEY (id_site) REFERENCES public.vle_sites(id_site) ON DELETE CASCADE;



ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;



ALTER TABLE ONLY public.vle_sites
    ADD CONSTRAINT vle_sites_course_presentation_id_fkey FOREIGN KEY (course_presentation_id) REFERENCES public.course_presentations(id) ON DELETE CASCADE;
