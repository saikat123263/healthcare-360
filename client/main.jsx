import React, {
  useState,
  useEffect,
  useContext,
  createContext,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Globe,
  Heart,
  HeartPulse,
  Hospital,
  Menu,
  Moon,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  Sun,
  TestTube2,
  Video,
  X,
  Brain,
  Smile,
  BookOpen,
  UserRound,
  LayoutDashboard,
  Bell,
  MessageCircle,
  FileText,
  LifeBuoy,
  ShoppingBag,
  BedDouble,
  LogOut,
  Plus,
  Sparkles,
  Users,
  Wallet,
  Settings,
  Send,
  Clock,
  Leaf,
  Upload,
  Mic,
  Camera,
} from "lucide-react";
import { io } from "socket.io-client";
import hero from "./hero.svg";
import { Directory, Dashboard, Support } from "./views.jsx";
import "./style.css";

const Context = createContext(null);
const useApp = () => useContext(Context);
async function api(path, options = {}) {
  const headers =
    options.body instanceof FormData
      ? {}
      : { "Content-Type": "application/json" };
  const response = await fetch("/api" + path, {
    credentials: "same-origin",
    ...options,
    headers: { ...headers, ...options.headers },
    body:
      options.body && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
const post = (path, body = {}) => api(path, { method: "POST", body });
const patch = (path, body) => api(path, { method: "PATCH", body });
const labels = {
  en: {
    home: "Home",
    doctors: "Find doctors",
    hospitals: "Hospitals",
    library: "Health library",
    signin: "Sign in",
    book: "Book an appointment",
    explore: "Explore services",
    eyebrow: "CONNECTED HEALTHCARE",
    title: "Better care starts here.",
    intro:
      "Find trusted specialists, manage appointments and access healthcare services in one convenient place.",
    help: "How can we help you?",
    sub: "Explore the care you need, all in one place.",
    special: "Find care by specialty",
  },
  hi: {
    home: "होम",
    doctors: "डॉक्टर खोजें",
    hospitals: "अस्पताल",
    library: "स्वास्थ्य पुस्तकालय",
    signin: "साइन इन",
    book: "अपॉइंटमेंट बुक करें",
    explore: "सेवाएँ देखें",
    eyebrow: "जुड़ी हुई स्वास्थ्य सेवा",
    title: "बेहतर देखभाल यहाँ से शुरू होती है।",
    intro: "विशेषज्ञ खोजें, अपॉइंटमेंट संभालें और स्वास्थ्य सेवाएँ एक ही जगह पाएँ।",
    help: "हम आपकी कैसे मदद करें?",
    sub: "एक ही जगह सभी स्वास्थ्य सेवाएँ देखें।",
    special: "विशेषज्ञता से देखभाल खोजें",
  },
  bn: {
    home: "হোম",
    doctors: "ডাক্তার খুঁজুন",
    hospitals: "হাসপাতাল",
    library: "স্বাস্থ্য গ্রন্থাগার",
    signin: "সাইন ইন",
    book: "অ্যাপয়েন্টমেন্ট বুক করুন",
    explore: "পরিষেবা দেখুন",
    eyebrow: "সংযুক্ত স্বাস্থ্যসেবা",
    title: "উন্নত যত্ন এখানেই শুরু।",
    intro:
      "বিশেষজ্ঞ খুঁজুন, অ্যাপয়েন্টমেন্ট পরিচালনা করুন এবং এক জায়গায় স্বাস্থ্যসেবা পান।",
    help: "আমরা কীভাবে সাহায্য করতে পারি?",
    sub: "এক জায়গায় স্বাস্থ্যসেবা দেখুন।",
    special: "বিশেষত্ব অনুযায়ী যত্ন খুঁজুন",
  },
};
function App() {
  const [user, setUser] = useState(null),
    [modal, setModal] = useState(null),
    [theme, setTheme] = useState(localStorage.theme || "light"),
    [lang, setLang] = useState(localStorage.lang || "en"),
    [toast, setToast] = useState("");
  const navigate = useNavigate();
  const t = labels[lang];
  useEffect(() => {
    api("/me")
      .then(setUser)
      .catch(() => {});
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    localStorage.lang = lang;
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const requireUser = (fn) => {
    if (!user) {
      setModal({ type: "auth" });
      return;
    }
    fn();
  };
  const logout = async () => {
    await post("/auth/logout");
    setUser(null);
    navigate("/");
    setToast("Signed out.");
  };
  const value = {
    user,
    setUser,
    modal,
    setModal,
    theme,
    setTheme,
    lang,
    setLang,
    t,
    toast: setToast,
    requireUser,
    logout,
    navigate,
  };
  return (
    <Context.Provider value={value}>
      <Header />
      <main className="shell">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/care/:kind" element={<Directory />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/support" element={<Support />} />
          <Route
            path="*"
            element={
              <div className="empty">
                <h2>Page not found</h2>
                <Link to="/">Return home</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <Footer />
      <Helper />
      {modal && <ModalHost />}
      {toast && (
        <div role="status" className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
function Brand() {
  return (
    <Link to="/" className="brand" aria-label="HealthCare 24 by 7 home">
      <span className="brandmark">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M15 5h10v10h10v10H25v10H15V25H5V15h10z" fill="white" />
          <path
            d="M9 21h6l3-6 4 12 3-6h6"
            stroke="#118487"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>
        HealthCare <b>24 × 7</b>
        <small>Connected care</small>
      </span>
    </Link>
  );
}
function Header() {
  const { user, setModal, theme, setTheme, lang, setLang, t } = useApp();
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => setMenu(false), [location.pathname]);
  return (
    <header className="header">
      <div className="header-inner">
        <Brand />
        <nav className={menu ? "nav open" : "nav"} aria-label="Main navigation">
          <NavLink end to="/">
            {t.home}
          </NavLink>
          <NavLink to="/care/doctors">{t.doctors}</NavLink>
          <NavLink to="/care/hospitals">{t.hospitals}</NavLink>
          <NavLink to="/care/library">{t.library}</NavLink>
          <button
            className="mobile-nav-action"
            onClick={() => {
              setMenu(false);
              setModal({ type: "search" });
            }}
          >
            Search all care
          </button>
          <button
            className="mobile-nav-action"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            Toggle color theme
          </button>
        </nav>
        <div className="header-actions">
          <button
            className="icon-btn"
            aria-label="Search all care"
            onClick={() => setModal({ type: "search" })}
          >
            <Search size={20} />
          </button>
          <label className="language">
            <Globe size={17} />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="en">EN</option>
              <option value="hi">हिं</option>
              <option value="bn">বাং</option>
            </select>
          </label>
          <button
            className="icon-btn theme-btn"
            aria-label="Toggle color theme"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          </button>
          {user ? (
            <Link className="btn small" to="/dashboard">
              <UserRound size={17} /> Dashboard
            </Link>
          ) : (
            <button
              className="btn small"
              onClick={() => setModal({ type: "auth" })}
            >
              {t.signin}
              <ArrowRight size={16} />
            </button>
          )}
          <button
            className="icon-btn mobile-menu"
            aria-label="Toggle menu"
            onClick={() => setMenu(!menu)}
          >
            <Menu size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}
const services = [
  {
    title: "Doctor appointments",
    desc: "Find a specialist and book a visit",
    icon: Stethoscope,
    kind: "doctors",
    color: "aqua",
  },
  {
    title: "Online consultation",
    desc: "Connect with a doctor remotely",
    icon: Video,
    kind: "consult",
    color: "blue",
  },
  {
    title: "Online pharmacy",
    desc: "Browse care products and orders",
    icon: Pill,
    kind: "pharmacy",
    color: "peach",
  },
  {
    title: "Lab tests",
    desc: "Book tests and home collection",
    icon: TestTube2,
    kind: "labs",
    color: "violet",
  },
];
const specialties = [
  { title: "Cardiology", icon: HeartPulse, color: "rose" },
  { title: "General medicine", icon: Activity, color: "aqua" },
  { title: "Mental health", icon: Brain, color: "violet" },
  { title: "Dental care", icon: Smile, color: "blue" },
];
function Home() {
  const { t } = useApp();
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="pulse-dot" />
            {t.eyebrow}
          </div>
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
          <div className="hero-actions">
            <Link className="btn" to="/care/doctors">
              <CalendarDays size={19} />
              {t.book}
              <ArrowRight size={18} />
            </Link>
            <a className="btn secondary" href="#services">
              {t.explore}
            </a>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <img src={hero} alt="" />
          <div className="art-tag">
            <span>
              <ShieldCheck size={19} />
            </span>
            <div>
              <b>Care you can trust</b>
              <small>Connected, secure care</small>
            </div>
          </div>
        </div>
      </section>
      <section id="services" className="section">
        <div className="section-head">
          <div>
            <div className="kicker">CARE SERVICES</div>
            <h2>{t.help}</h2>
            <p>{t.sub}</p>
          </div>
        </div>
        <div className="service-grid">
          {services.map(({ title, desc, icon: Icon, kind, color }) => (
            <Link className="service-card" key={kind} to={"/care/" + kind}>
              <span className={"icon-tile " + color}>
                <Icon size={26} strokeWidth={1.8} />
              </span>
              <ArrowUpRight className="card-arrow" size={19} />
              <h3>{title}</h3>
              <p>{desc}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="section specialty-section">
        <div className="section-head">
          <div>
            <div className="kicker">SPECIALTIES</div>
            <h2>{t.special}</h2>
          </div>
          <Link className="text-link" to="/care/doctors">
            View all doctors <ArrowRight size={17} />
          </Link>
        </div>
        <div className="special-grid">
          {specialties.map(({ title, icon: Icon, color }) => (
            <Link
              key={title}
              className="special-card"
              to={"/care/doctors?q=" + encodeURIComponent(title)}
            >
              <span className={"icon-tile " + color}>
                <Icon size={23} />
              </span>
              <b>{title}</b>
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>
      <section className="more-strip">
        <span>
          <Heart size={21} /> More ways to care
        </span>
        <Link to="/care/mental">
          Mental wellness <ArrowRight size={15} />
        </Link>
        <Link to="/care/dental">
          Dental care <ArrowRight size={15} />
        </Link>
        <Link to="/care/conditions">
          Condition guide <ArrowRight size={15} />
        </Link>
      </section>
    </>
  );
}
function Footer() {
  return (
    <footer className="footer">
      <div>
        <span>HealthCare 24 × 7</span>
        <small>Educational demo · Synthetic data</small>
      </div>
      <div>
        <Link to="/support">Support</Link>
        <Link to="/care/library">Health library</Link>
        <Link to="/care/conditions">Condition guide</Link>
      </div>
    </footer>
  );
}
function ModalHost() {
  const { modal, setModal } = useApp();
  useEffect(() => {
    const fn = (e) => {
      if (e.key === "Escape") setModal(null);
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setModal(null);
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={modal.type}
      >
        <button
          className="icon-btn close"
          aria-label="Close dialog"
          onClick={() => setModal(null)}
        >
          <X size={20} />
        </button>
        {modal.type === "auth" ? (
          <Auth />
        ) : modal.type === "search" ? (
          <SearchModal />
        ) : modal.type === "book" ? (
          <Booking provider={modal.provider} video={modal.video} />
        ) : modal.type === "lab" ? (
          <LabBooking test={modal.test} />
        ) : modal.type === "chat" ? (
          <Consult visit={modal.visit} />
        ) : null}
      </div>
    </div>
  );
}
function FormError({ error }) {
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : null;
}
function Auth() {
  const { setUser, setModal, toast, navigate } = useApp();
  const [mode, setMode] = useState("login"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [demoToken, setDemoToken] = useState("");
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = Object.fromEntries(new FormData(e.target));
    try {
      if (mode === "reset-request") {
        const r = await post("/auth/reset-request", f);
        setDemoToken(r.demoToken || "");
        setMode("reset");
        return;
      }
      if (mode === "reset") {
        await post("/auth/reset", {
          token: f.token || demoToken,
          password: f.password,
        });
        setMode("login");
        return;
      }
      const u = await post("/auth/" + mode, f);
      setUser(u);
      setModal(null);
      toast("Signed in successfully.");
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  function demo() {
    const form = document.getElementById("auth-form");
    form.email.value = "patient@healthcare.test";
    form.password.value = "CareDemo2026!";
  }
  return (
    <>
      <div className="modal-icon aqua">
        <UserRound />
      </div>
      <h2>
        {
          {
            login: "Welcome back",
            register: "Create your account",
            "reset-request": "Reset password",
            reset: "Choose a new password",
          }[mode]
        }
      </h2>
      <p className="muted">Access your HealthCare 24 × 7 account.</p>
      <form id="auth-form" onSubmit={submit}>
        {mode === "register" && (
          <label>
            Full name
            <input name="name" required maxLength={100} />
          </label>
        )}
        {mode !== "reset" && (
          <label>
            Email address
            <input name="email" type="email" required autoComplete="email" />
          </label>
        )}
        {mode === "reset" && !demoToken && (
          <label>
            Reset token
            <input name="token" required />
          </label>
        )}
        {!["reset-request"].includes(mode) && (
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        <FormError error={error} />
        <button className="btn" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : mode === "register"
                ? "Create account"
                : "Continue"}
        </button>
      </form>
      <div className="modal-links">
        {mode === "login" ? (
          <>
            <button onClick={() => setMode("register")}>Create account</button>
            <button onClick={() => setMode("reset-request")}>
              Forgot password?
            </button>
            <button onClick={demo}>Fill demo login</button>
          </>
        ) : (
          <button onClick={() => setMode("login")}>Back to sign in</button>
        )}
      </div>
    </>
  );
}
function SearchModal() {
  const { navigate, setModal } = useApp();
  const [q, setQ] = useState("");
  return (
    <>
      <div className="modal-icon aqua">
        <Search />
      </div>
      <h2>Search healthcare</h2>
      <p className="muted">
        Search doctors, hospitals, products, tests and articles.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate("/care/search?q=" + encodeURIComponent(q));
          setModal(null);
        }}
      >
        <label>
          Search terms
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            required
            placeholder="Try cardiology"
          />
        </label>
        <button className="btn">
          Search <ArrowRight size={17} />
        </button>
      </form>
    </>
  );
}
function Booking({ provider, video }) {
  const { setModal, toast, navigate } = useApp();
  const [slots, setSlots] = useState(null),
    [error, setError] = useState(""),
    [slot, setSlot] = useState("");
  useEffect(() => {
    api("/providers/" + provider.id + "/slots")
      .then(setSlots)
      .catch((e) => setError(e.message));
  }, [provider.id]);
  async function submit(e) {
    e.preventDefault();
    try {
      await post("/appointments", {
        slotId: slot,
        mode: video ? "VIDEO" : "IN_PERSON",
      });
      setModal(null);
      toast("Appointment booked.");
      navigate("/dashboard");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <div className="modal-icon aqua">
        <CalendarDays />
      </div>
      <h2>Book with {provider.name}</h2>
      <p className="muted">{provider.specialty} · Choose an available time.</p>
      <form onSubmit={submit}>
        <label>
          Available time
          <select
            required
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
          >
            <option value="">
              {slots === null
                ? "Loading…"
                : slots.length
                  ? "Select a time"
                  : "No times available"}
            </option>
            {slots?.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.startsAt).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <FormError error={error} />
        <button className="btn" disabled={!slot}>
          Confirm booking
        </button>
      </form>
    </>
  );
}
function LabBooking({ test }) {
  const { setModal, toast, navigate } = useApp();
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      await post("/labs/book", {
        testId: test.id,
        collection: f.collection,
        scheduledAt: new Date(f.time).toISOString(),
      });
      setModal(null);
      toast("Lab test booked.");
      navigate("/dashboard");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <h2>Book {test.name}</h2>
      <form onSubmit={submit}>
        <label>
          Collection
          <select name="collection">
            <option value="CENTRE">At centre</option>
            {test.home && <option value="HOME">Home collection</option>}
          </select>
        </label>
        <label>
          Appointment time
          <input name="time" type="datetime-local" required />
        </label>
        <FormError error={error} />
        <button className="btn">Confirm booking</button>
      </form>
    </>
  );
}

export { useApp, api, post, patch, FormError };
function Consult({ visit }) {
  const { user } = useApp();
  const [messages, setMessages] = useState([]),
    [error, setError] = useState(""),
    [calling, setCalling] = useState(false);
  const socket = useRef(null),
    peer = useRef(null),
    stream = useRef(null),
    local = useRef(null),
    remote = useRef(null);
  useEffect(() => {
    api("/appointments/" + visit.id + "/messages")
      .then(setMessages)
      .catch((e) => setError(e.message));
    const s = io();
    socket.current = s;
    s.emit("join", visit.id);
    s.on("message", (m) => setMessages((old) => [...old, m]));
    s.on("signal", async ({ signal }) => {
      try {
        if (!peer.current) await startPeer(false);
        const p = peer.current;
        if (signal.description) {
          await p.setRemoteDescription(signal.description);
          if (signal.description.type === "offer") {
            await p.setLocalDescription(await p.createAnswer());
            s.emit("signal", {
              visitId: visit.id,
              signal: { description: p.localDescription },
            });
          }
        }
        if (signal.candidate) await p.addIceCandidate(signal.candidate);
      } catch (e) {
        setError("Call connection failed: " + e.message);
      }
    });
    return () => {
      s.disconnect();
      peer.current?.close();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, [visit.id]);
  async function startPeer(offer) {
    if (peer.current) return;
    const media = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: true,
    });
    stream.current = media;
    setCalling(true);
    if (local.current) local.current.srcObject = media;
    const p = new RTCPeerConnection();
    peer.current = p;
    media.getTracks().forEach((t) => p.addTrack(t, media));
    p.ontrack = (e) => {
      if (remote.current) remote.current.srcObject = e.streams[0];
    };
    p.onicecandidate = (e) => {
      if (e.candidate)
        socket.current.emit("signal", {
          visitId: visit.id,
          signal: { candidate: e.candidate },
        });
    };
    if (offer) {
      await p.setLocalDescription(await p.createOffer());
      socket.current.emit("signal", {
        visitId: visit.id,
        signal: { description: p.localDescription },
      });
    }
  }
  async function send(e) {
    e.preventDefault();
    const f = e.currentTarget;
    const text = new FormData(f).get("text");
    try {
      await post("/appointments/" + visit.id + "/messages", { text });
      f.reset();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <h2>Consultation chat</h2>
      <p className="muted">Private conversation with your care team.</p>
      <div className="chat-log">
        {messages.map((m) => (
          <p key={m.id} className={m.senderId === user.id ? "mine" : ""}>
            {m.text}
          </p>
        ))}
      </div>
      <form className="inline-form" onSubmit={send}>
        <label>
          Message
          <input name="text" required maxLength={2000} />
        </label>
        <button className="btn">
          <Send size={17} /> Send
        </button>
      </form>
      <div className="video-grid">
        <video ref={local} autoPlay muted playsInline />
        <video ref={remote} autoPlay playsInline />
      </div>
      <button
        className="btn secondary"
        disabled={calling}
        onClick={() =>
          startPeer(true).catch((e) =>
            setError("Camera or microphone unavailable."),
          )
        }
      >
        <Video size={17} /> Start audio/video
      </button>
      <FormError error={error} />
    </>
  );
}
function Helper() {
  const [open, setOpen] = useState(false),
    [answer, setAnswer] = useState("");
  const { navigate } = useApp();
  const choices = [
    ["Book a doctor", "/care/doctors"],
    ["Book a lab test", "/care/labs"],
    ["Manage my account", "/dashboard"],
    ["Contact support", "/support"],
  ];
  return (
    <div className="helper">
      {open && (
        <div className="helper-panel">
          <h3>Care assistant</h3>
          <p>I can help you find your way around the website.</p>
          {choices.map(([label, path]) => (
            <button
              key={path}
              onClick={() => {
                navigate(path);
                setOpen(false);
              }}
            >
              {label} <ArrowRight size={15} />
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(new FormData(e.target).get("q")).toLowerCase();
              setAnswer(
                q.includes("book") || q.includes("doctor")
                  ? "Use Find doctors to choose a provider and time."
                  : q.includes("pay")
                    ? "Open your dashboard to view invoices and test payments."
                    : "For account help, open Support. For medical advice, speak with a clinician.",
              );
            }}
          >
            <label>
              Ask for help
              <input name="q" placeholder="Type a question" required />
            </label>
            <button className="btn small">Ask</button>
          </form>
          {answer && <p role="status">{answer}</p>}
        </div>
      )}
      <button
        className="helper-toggle"
        aria-label={open ? "Close care assistant" : "Open care assistant"}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
export async function payInvoice(id) {
  const result = await post("/payments/" + id);
  if (result.mode === "local-simulation") return "Demo payment recorded.";
  if (!window.Razorpay)
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () =>
        reject(new Error("Could not load Razorpay test checkout."));
      document.head.appendChild(script);
    });
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: result.key,
      order_id: result.order.id,
      amount: result.order.amount,
      currency: "INR",
      name: "HealthCare 24 × 7",
      description: "Test payment",
      handler: async (p) => {
        try {
          await post("/payments/" + id + "/verify", {
            orderId: p.razorpay_order_id,
            paymentId: p.razorpay_payment_id,
            signature: p.razorpay_signature,
          });
          resolve("Test payment verified.");
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => reject(new Error("Checkout closed.")) },
    });
    checkout.open();
  });
}
