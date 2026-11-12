import { useT } from '../i18n';
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  TrendingUp,
  Youtube,
  MessageSquare,
  FileQuestion,
  Mic,
  Menu,
  X,
  Check,
  ShieldCheck,
  GraduationCap,
  Users,
  LineChart,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Brand, { BrandMark } from "../components/Brand";
import { LanguageToggle } from "../i18n";
import useLandingMotion from "../hooks/useLandingMotion";
import useHeroOrbit from "../hooks/useHeroOrbit";
import "../styles/landing.css";

const team = [
  "Abdullah Mohammed Shehdada",
  "Basem Hamdi Daqarem",
  "Nizar Yousef Alqerem",
];
const SHOWCASE_VIDEO = "/edufusion-showcase.mp4";
const SHOWCASE_POSTER = "/edufusion-showcase-poster.jpg";
/** Pause the showcase when it is out of view to avoid unnecessary playback. */
const PreviewFilm = () => {
  const localize = useT();
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (failed) return;
    const video = videoRef.current;
    if (!video) return;
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play()?.catch(() => {});
      else video.pause();
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [failed]);
  return (
    <div className="story-preview" ref={containerRef}>
      <div className="film-frame">
        {!failed ? <video ref={videoRef} src={SHOWCASE_VIDEO} muted playsInline autoPlay={!window.IntersectionObserver} loop controls preload="metadata"
          aria-label={localize("landing.edufusion_product_showcase")} poster={SHOWCASE_POSTER}
          onError={() => setFailed(true)}
        /> : <img src={SHOWCASE_POSTER} width="1920" height="1080" loading="lazy" alt={localize("landing.edufusion_product_showcase_poster")} />}
      </div>
    </div>
  );
};

export default function Landing() {
  const localize = useT();
  const tools = [
    {
      name: "EduPredict",
      label: localize("landing.a_clearer_path_forward"),
      icon: TrendingUp,
      className: "mint",
      description:
        localize("landing.understand_academic_risk_early_follow_your"),
      points: [
        localize("landing.riskIndicators"),
        localize("landing.courseProgress"),
      ],
      route: "my-prediction",
    },
    {
      name: "LectureScribe",
      label: localize("landing.every_lecture_within_reach"),
      icon: Youtube,
      className: "peach",
      description:
        localize("landing.turn_recorded_lectures_into_readable_transcripts"),
      points: [
        localize("landing.transcribe"),
        localize("landing.notes"),
      ],
      route: "lecturescribe",
    },
    {
      name: localize("nav.chatbot"),
      label: localize("landing.good_questions_clear_answers"),
      icon: MessageSquare,
      className: "sage",
      description:
        localize("landing.ask_about_university_life_programmes_and"),
      points: [localize("landing.knowledge"), localize("landing.conversations")],
      route: "chatbot",
    },
    {
      name: localize("nav.quiz"),
      label: localize("landing.turn_your_notes_into_know_how"),
      icon: FileQuestion,
      className: "cream",
      description:
        localize("landing.upload_your_course_material_and_create"),
      points: [
        localize("landing.questionTypes"),
        localize("landing.questionSets"),
      ],
      route: "question-gen",
    },
    {
      name: localize("nav.oral"),
      label: localize("landing.find_confidence_in_your_own_voice"),
      icon: Mic,
      className: "oral",
      description:
        localize("landing.practise_answering_aloud_with_an_ai"),
      points: [
        localize("landing.voicePractice"),
        localize("landing.examFeedback"),
      ],
      route: "oral-exam",
    },
  ];
  const nav = [
    ["#tools", localize("landing.toolkit")],
    ["#how", localize("landing.how")],
    ["#about", localize("landing.story")],
  ];
  const { isAuthenticated, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef(null);
  const heroRef = useRef(null);
  useHeroOrbit(heroRef);
  const menuButtonRef = useRef(null);
  useLandingMotion(rootRef, localize);
  useEffect(() => {
    if (!menuOpen) return;
    const dismiss = event => {
      if (event.key === 'Escape') { setMenuOpen(false); menuButtonRef.current?.focus(); }
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [menuOpen]);
  const cta = isAuthenticated ? "/dashboard" : "/beta/request";
  const toolLink = (route) =>
    isAuthenticated
      ? `/dashboard/${route === "my-prediction" && user?.role !== "student" ? (user?.role === "learner" ? "edupredict" : "ai-tool") : route}`
      : "/login";
  return (
    <div className="landing-page" ref={rootRef}>
      <a href="#main" className="skip-link">
        {localize("landing.skip_to_content")}
      </a>
      <header className="landing-nav">
        <div className="site-container nav-inner">
          <Link to="/" aria-label={localize("landing.edufusion_home")}>
            <Brand />
          </Link>
          <nav aria-label={localize("landing.main_navigation")} className="desktop-nav">
            {nav.map(([href, label]) => (
              <a href={href} key={href}>
                {label}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <LanguageToggle />
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="nav-signin"
            >
              {isAuthenticated ? localize("landing.dashboard") : localize("landing.sign_in")}
            </Link>
            <Link to={cta} className="button-primary nav-cta">
              {isAuthenticated ? localize("landing.open_workspace") : localize("landing.get_early_access")} <ArrowUpRight size={16} />
            </Link>
            <button
              ref={menuButtonRef}
              onClick={() => setMenuOpen(!menuOpen)}
              className="mobile-menu"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? 'landing-mobile-nav' : undefined}
              aria-label={menuOpen ? localize("landing.close_menu") : localize("landing.open_menu")}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav id="landing-mobile-nav" className="mobile-nav" aria-label={localize("landing.mobile_navigation")}>
            {nav.map(([href, label]) => (
              <a href={href} key={href} onClick={() => setMenuOpen(false)}>
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>
      <main id="main">
        <section className="site-container hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="brand-dot" /> {localize("landing.a_little_more_connected")}
            </p>
            <h1>
              {localize("landing.all_your_learning")}
              <br />{localize("landing.a_world_of")}
              <br />
              <em>{localize("landing.possibility")}</em>
            </h1>
            <p className="hero-description">
              {localize("landing.from_the_first_question_to_your")}
            </p>
            <div className="hero-actions">
              <Link to={cta} className="button-primary">
                {isAuthenticated
                  ? localize("landing.open_your_workspace")
                  : localize("landing.get_early_access")}
                <ArrowUpRight size={18} />
              </Link>
              <a href="#preview" className="text-link">
                {localize("landing.meet_edufusion")} <ArrowRight size={17} />
              </a>
            </div>
            <p className="hero-note">
              {localize("landing.five_connected_tools_one_account_your")}
            </p>
          </div>
          <div
            ref={heroRef}
            className="hero-art"
            aria-label={localize("landing.five_learning_tools_connected_through_edufusion")}
          >
            <div className="art-core">
              <BrandMark />
              <span>
                {localize("landing.built_around")}
                <br />
                <strong>{localize("landing.your_learning")}</strong>
              </span>
            </div>
            {tools.map((tool, i) => (
              <a
                href="#tools"
                className={`orbit-card orbit-card-${i} ${tool.className}`}
                key={tool.route}
              >
                <span className="orbit-icon"><tool.icon size={21} aria-hidden="true" /></span>
                <span className="orbit-label"><span className="orbit-number" aria-hidden="true">0{i + 1}</span>{tool.name}</span>
              </a>
            ))}
            <div className="art-caption">
              <span className="brand-dot" /> {localize("landing.a_fresh_perspective_on_education")}
            </div>
          </div>
        </section>
        <div className="platform-strip">
          <div className="site-container">
            <span>{localize("landing.one_space_five_possibilities")}</span>
            {tools.map((t) => (
              <a key={t.route} href="#tools">
                <t.icon size={18} />
                {t.name}
              </a>
            ))}
          </div>
        </div>
        <section id="tools" className="site-container section-space toolkit-section" aria-labelledby="toolkit-title">
         <div className="toolkit-stage">
          <div className="section-heading toolkit-context">
            <div>
              <p className="eyebrow">{localize("landing.your_everyday_toolkit")}</p>
              <h2 id="toolkit-title">
                {localize("landing.make_room_for")}
                <br />
                <em>{localize("landing.the_way_you_learn")}</em>
              </h2>
            </div>
            <p>
              {localize("landing.one_learning_journey_five_connected_tools")}
            </p>
            <ol className="toolkit-steps" aria-label={localize("landing.your_toolkit_sequence")}>
              {tools.map((tool, i) => <li key={tool.route} className="toolkit-step">
                <a href={`#tool-${tool.route}`} data-tool-index={i} aria-controls={`tool-${tool.route}`}>
                  <span className="toolkit-step-number">0{i + 1}</span>{" "}<span className="toolkit-step-name">{tool.name}</span>
                </a>
              </li>)}
            </ol>
            <p className="toolkit-current">{localize("landing.one_learning_journey_five_connected_tools")}</p>
          </div>
          <div className="tool-grid">
            {tools.map((t, i) => (
              <article key={t.route} id={`tool-${t.route}`} className={`tool-card ${t.className}`} data-tool-name={t.name} aria-labelledby={`tool-title-${t.route}`}>
                <div className="tool-top">
                  <span className="tool-icon">
                    <t.icon size={25} />
                  </span>
                  <span className="tool-number">
                    0{i + 1} / {t.name}
                  </span>
                  <ArrowUpRight size={21} />
                </div>
                <h3 id={`tool-title-${t.route}`}>{t.label}</h3>
                <p>{t.description}</p>
                <ul>
                  {t.points.map((p) => (
                    <li key={p}>
                      <Check size={15} />
                      {p}
                    </li>
                  ))}
                </ul>
                <Link to={toolLink(t.route)} className="tool-link">
                  {localize("landing.explore")} {t.name}
                  <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
         </div>
        </section>
        <section id="preview" className="film-section scroll-story" aria-labelledby="story-title">
          <div className="story-stage">
            <div className="story-heading">
              <h2 id="story-title">{localize("landing.see_it_all")} <em>{localize("landing.come_together")}</em></h2>
              <p>{localize("landing.from_your_next_question_to_your")}</p>
            </div>
            <div className="story-tools" aria-label={localize("landing.explore_the_connected_tools")}>
              {tools.map(tool => <Link key={tool.route} to={toolLink(tool.route)} className={`story-tool ${tool.className}`}>
                <tool.icon size={18} aria-hidden="true" /><span>{tool.name}</span><ArrowUpRight size={14} aria-hidden="true" />
              </Link>)}
            </div>
            <PreviewFilm />
          </div>
        </section>
        <section id="audience" className="site-container section-space">
          <p className="eyebrow">{localize("landing.a_shared_purpose")}</p>
          <h2>
            {localize("landing.for_the_people")}
            <br />
            <em>{localize("landing.behind_the_progress")}</em>
          </h2>
          <div className="audience-grid">
            {[
              {
                icon: GraduationCap,
                title: localize("landing.students"),
                text: localize("landing.find_clarity_in_your_courses_study"),
              },
              {
                icon: Users,
                title: localize("landing.instructors"),
                text: localize("landing.give_your_material_a_second_life"),
              },
              {
                icon: LineChart,
                title: localize("landing.academic_advisors"),
                text: localize("landing.see_the_signals_sooner_follow_academic"),
              },
            ].map((a, i) => (
              <article key={a.title}>
                <span className="audience-index">0{i + 1}</span>
                <a.icon size={28} />
                <h3>{a.title}</h3>
                <p>{a.text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="how" className="site-container section-space">
          <div className="how-panel">
            <div>
              <p className="eyebrow">{localize("landing.small_steps_new_possibilities")}</p>
              <h2>
                {localize("landing.your_next_chapter")}
                <br />
                {localize("landing.starts")} <em>{localize("landing.right_here")}</em>
              </h2>
              <Link to={cta} className="button-primary">
                {isAuthenticated ? localize("landing.open_your_workspace") : localize("landing.get_early_access")}
                <ArrowUpRight size={18} />
              </Link>
            </div>
            <ol>
              {[
                {
                  title: localize("landing.make_yourself_at_home"),
                  text: localize("landing.request_early_access_or_sign_in"),
                },
                {
                  title: localize("landing.choose_what_you_need"),
                  text: localize("landing.a_lecture_to_revisit_a_question"),
                },
                {
                  title: localize("landing.take_your_next_step"),
                  text: localize("landing.use_your_results_to_revise_practise"),
                },
              ].map((step, i) => (
                <li key={step.title}>
                  <span>0{i + 1}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section
          id="about"
          className="site-container about-section section-space"
        >
          <div>
            <p className="eyebrow">{localize("landing.the_edufusion_ai_platform")}</p>
            <h2>
              {localize("landing.better_connected")}
              <br />
              <em>{localize("landing.better_together")}</em>
            </h2>
            <p>
              {localize("landing.edufusion_ai_brings_five_education_tools")}
            </p>
            <div className="privacy-note">
              <ShieldCheck size={20} />
              <span>
                {localize("landing.access_follows_your_role_your_student")}
              </span>
            </div>
          </div>
          <div className="team-panel">
            <p className="eyebrow">{localize("landing.the_people_behind_edufusion")}</p>
            {team.map((name, i) => (
              <div key={name}>
                <span>0{i + 1}</span>
                {name}
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="site-container site-footer">
        <Link to="/" aria-label={localize("landing.edufusion_home")}>
          <Brand />
        </Link>
        <p>{localize("landing.all_your_learning_in_one_place")}</p>
        <nav aria-label={localize("landing.legal")} className="flex gap-4 text-sm">
          <Link to="/privacy">{localize("landing.privacy")}</Link>
          <Link to="/terms">{localize("landing.terms")}</Link>
        </nav>
        <a href="#main">{localize("landing.back_to_top")}</a>
      </footer>
    </div>
  );
}
