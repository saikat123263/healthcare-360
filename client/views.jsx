import React, { useState, useEffect } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  Search,
  ArrowRight,
  CalendarDays,
  Stethoscope,
  Hospital,
  BookOpen,
  Video,
  ShoppingBag,
  FileText,
  TestTube2,
  Heart,
  MessageCircle,
  Send,
  ShieldCheck,
  Plus,
  Mic,
  Camera,
  UserRound,
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { useApp, api, post, patch, FormError, payInvoice } from "./main.jsx";

const titles = {
  doctors: "Find doctors",
  consult: "Online consultations",
  hospitals: "Hospital directory",
  pharmacy: "Online pharmacy",
  labs: "Diagnostic tests",
  library: "Health library",
  conditions: "Condition guide",
  mental: "Mental health care",
  dental: "Dental care",
  search: "Search results",
};
const money = (n) => "₹" + (n / 100).toLocaleString("en-IN");
function useLoad(path) {
  const [result, setResult] = useState(null),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    if (!path) return;
    setResult(null);
    setError("");
    api(path)
      .then((d) => {
        if (live) setResult({ path, data: d });
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [path, version]);
  return {
    data: result?.path === path ? result.data : null,
    error,
    reload: () => setVersion((v) => v + 1),
  };
}
export function Directory() {
  const { kind } = useParams();
  const loc = useLocation();
  const initial = new URLSearchParams(loc.search).get("q") || "";
  const [q, setQ] = useState(initial),
    [page, setPage] = useState(1),
    [cart, setCart] = useState({}),
    [rx, setRx] = useState(""),
    [error, setError] = useState("");
  const { user, requireUser, setModal, toast, navigate } = useApp();
  useEffect(() => {
    setQ(initial);
    setPage(1);
    setError("");
    setCart({});
  }, [kind, initial]);
  const apiKind = ["consult", "mental", "dental"].includes(kind)
    ? "doctors"
    : kind === "conditions"
      ? "library"
      : kind === "search"
        ? "all"
        : kind;
  const { data, error: loadError } = useLoad(
    "/directory?kind=" +
      encodeURIComponent(apiKind) +
      "&q=" +
      encodeURIComponent(q) +
      "&page=" +
      page,
  );
  const doctors = (data?.doctors || []).filter((d) =>
    kind === "mental"
      ? d.role === "THERAPIST"
      : kind === "dental"
        ? d.role === "DENTIST"
        : kind === "consult"
          ? d.role === "DOCTOR"
          : true,
  );
  const articles = (data?.articles || []).filter((a) =>
    kind === "conditions" ? a.category === "Condition" : true,
  );
  const buy = () =>
    requireUser(async () => {
      try {
        const items = Object.entries(cart)
          .filter(([, v]) => v > 0)
          .map(([productId, quantity]) => ({ productId, quantity }));
        await post("/orders", { items, rxRecordId: rx || undefined });
        setCart({});
        toast("Order submitted for review.");
        navigate("/dashboard");
      } catch (e) {
        setError(e.message);
      }
    });
  return (
    <div className="page">
      <div className="page-heading">
        <div className="kicker">HEALTHCARE SERVICES</div>
        <h1>{titles[kind] || "Care directory"}</h1>
        <p className="muted">
          Explore available care and manage your next step.
        </p>
      </div>
      <div className="search-field">
        <Search size={20} />
        <input
          aria-label="Search directory"
          placeholder="Search by name or specialty"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <FormError error={loadError || error} />
      {!data && !loadError && (
        <p role="status" className="muted">
          Loading care options…
        </p>
      )}
      {doctors.length > 0 && (
        <>
          <h2>Care professionals</h2>
          <div className="result-grid">
            {doctors.map((d) => (
              <article className="result-card" key={d.id}>
                <div className="avatar">
                  <UserRound size={28} />
                </div>
                <span className="badge">{d.role.toLowerCase()}</span>
                <h3>{d.name}</h3>
                <p>{d.specialty}</p>
                <p className="muted">{d.bio}</p>
                <button
                  className="btn"
                  onClick={() =>
                    requireUser(() =>
                      setModal({
                        type: "book",
                        provider: d,
                        video: kind === "consult",
                      }),
                    )
                  }
                >
                  <CalendarDays size={17} /> Book{" "}
                  {kind === "consult" ? "video visit" : "visit"}
                </button>
              </article>
            ))}
          </div>
          {["doctors", "consult"].includes(kind) && (
            <div className="pagination">
              <button
                className="btn secondary"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>Page {page}</span>
              <button
                className="btn secondary"
                disabled={doctors.length < 12}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
      {(data?.hospitals || []).length > 0 && (
        <>
          <h2>Hospitals</h2>
          <div className="result-grid">
            {data.hospitals.map((h) => (
              <article className="result-card" key={h.id}>
                <span className="icon-tile blue">
                  <Hospital />
                </span>
                <h3>{h.name}</h3>
                <p>{h.address}</p>
                <p>
                  <b>Departments</b>{" "}
                  {h.departments.map((d) => d.name).join(", ")}
                </p>
                <p>
                  <b>Facilities</b> {h.facilities}
                </p>
                <p className="muted">{h.emergency}</p>
                <Link className="text-link" to="/care/doctors">
                  Find a doctor <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        </>
      )}
      {(data?.products || []).length > 0 && (
        <>
          <h2>Care products</h2>
          <p className="muted">
            Synthetic catalog. Orders require review. No medicine is dispensed.
          </p>
          <div className="result-grid">
            {data.products.map((p) => (
              <article className="result-card" key={p.id}>
                <span className="icon-tile peach">
                  <ShoppingBag />
                </span>
                <h3>{p.name}</h3>
                <p>
                  {p.category} · {money(p.price)}
                </p>
                <p className="muted">
                  {p.stock} available{" "}
                  {p.requiresRx ? "· Prescription required" : ""}
                </p>
                <button
                  className="btn"
                  disabled={p.stock === 0}
                  onClick={() =>
                    setCart((c) => ({
                      ...c,
                      [p.id]: Math.min(10, p.stock, (c[p.id] || 0) + 1),
                    }))
                  }
                >
                  <Plus size={16} /> Add to cart ({cart[p.id] || 0})
                </button>
                {cart[p.id] > 0 && (
                  <button
                    className="plain"
                    onClick={() =>
                      setCart((c) => ({ ...c, [p.id]: c[p.id] - 1 }))
                    }
                  >
                    Remove one
                  </button>
                )}
              </article>
            ))}
          </div>
          {Object.values(cart).some(Boolean) && (
            <div className="panel">
              <h3>Review cart</h3>
              <p>
                {Object.values(cart).reduce((a, b) => a + b, 0)} items selected
              </p>
              <label>
                Prescription record ID if required
                <input
                  value={rx}
                  onChange={(e) => setRx(e.target.value)}
                  placeholder="Record ID"
                />
              </label>
              <button className="btn" onClick={buy}>
                Submit order for review
              </button>
            </div>
          )}
        </>
      )}
      {(data?.tests || []).length > 0 && (
        <>
          <h2>Available tests</h2>
          <div className="result-grid">
            {data.tests.map((t) => (
              <article className="result-card" key={t.id}>
                <span className="icon-tile violet">
                  <TestTube2 />
                </span>
                <h3>{t.name}</h3>
                <p>
                  {money(t.price)} ·{" "}
                  {t.home ? "Home collection available" : "Centre collection"}
                </p>
                <button
                  className="btn"
                  onClick={() =>
                    requireUser(() => setModal({ type: "lab", test: t }))
                  }
                >
                  Book test
                </button>
              </article>
            ))}
          </div>
        </>
      )}
      {articles.length > 0 && (
        <>
          <h2>Health information</h2>
          <div className="result-grid">
            {articles.map((a) => (
              <article className="result-card" key={a.id}>
                <span className="badge">{a.category}</span>
                <h3>{a.title}</h3>
                <p>{a.summary}</p>
                <details>
                  <summary>Read overview</summary>
                  <p>{a.body}</p>
                  <a href={a.sourceUrl} target="_blank" rel="noreferrer">
                    Read source at MedlinePlus ↗
                  </a>
                </details>
              </article>
            ))}
          </div>
        </>
      )}
      {data &&
        !doctors.length &&
        !(data.hospitals || []).length &&
        !(data.products || []).length &&
        !(data.tests || []).length &&
        !articles.length && (
          <p className="empty">No matching results. Try another search.</p>
        )}
      {kind === "conditions" && (
        <div className="panel">
          <h3>Educational symptom assistant</h3>
          <p>
            Choose a topic to explore general information. This tool does not
            diagnose symptoms.
          </p>
          <Link className="text-link" to="/care/conditions?q=pressure">
            Blood pressure information <ArrowRight size={16} />
          </Link>{" "}
          <Link className="text-link" to="/care/conditions?q=diabetes">
            Diabetes information <ArrowRight size={16} />
          </Link>
          <p className="muted">
            For urgent symptoms, contact local emergency services. For personal
            advice, speak with a clinician.
          </p>
        </div>
      )}
    </div>
  );
}
function ActionForm({ title, fields, onSubmit, button = "Save", after }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await onSubmit(Object.fromEntries(new FormData(form)), form);
      form.reset();
      after?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel" onSubmit={submit}>
      <h3>{title}</h3>
      {fields.map((f) => (
        <label key={f.name}>
          {f.label}
          {f.options ? (
            <select name={f.name} required>
              {f.options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : f.type === "textarea" ? (
            <textarea name={f.name} required={f.required !== false} />
          ) : (
            <input
              name={f.name}
              type={f.type || "text"}
              required={f.required !== false}
              defaultValue={f.value || ""}
            />
          )}
        </label>
      ))}
      <FormError error={error} />
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : button}
      </button>
    </form>
  );
}
export function Dashboard() {
  const { user, setUser, setModal, toast, logout } = useApp();
  const [tab, setTab] = useState("Appointments"),
    [selected, setSelected] = useState(null);
  const patient = user?.role === "PATIENT",
    admin = user?.role === "ADMIN";
  const tabs = admin
    ? ["Overview", "Appointments", "Orders", "Inventory", "Content", "Support"]
    : patient
      ? [
          "Appointments",
          "Records",
          "Wellness",
          "Orders",
          "Lab tests",
          "Notifications",
          "Profile",
        ]
      : [
          "Appointments",
          ...(user?.role === "PHARMACIST" ? ["Orders"] : []),
          ...(user?.role === "LAB_TECH" ? ["Lab tests"] : []),
          ...(user?.role === "RECEPTIONIST" ? ["Beds"] : []),
          "Records",
          "Notifications",
          "Profile",
        ];
  useEffect(() => {
    if (admin && tab === "Appointments" && selected === null)
      setTab("Overview");
  }, [admin]);
  const paths = {
    Appointments: "/appointments",
    Records: "/records",
    Wellness: "/wellness",
    Orders: "/orders",
    "Lab tests": "/labs/bookings",
    Notifications: "/notifications",
    Overview: "/admin/overview",
    Inventory: "/admin/overview",
    Content: "/admin/overview",
    Support: "/support",
    Beds: user?.hospitalId ? "/hospitals/" + user.hospitalId + "/beds" : null,
  };
  const { data, error, reload } = useLoad(user ? paths[tab] : null);
  async function action(path, body) {
    await patch(path, body);
    toast("Updated successfully.");
    reload();
  }
  if (!user)
    return (
      <div className="empty">
        <h2>Sign in to your dashboard</h2>
        <button className="btn" onClick={() => setModal({ type: "auth" })}>
          Sign in
        </button>
      </div>
    );
  return (
    <div className="page">
      <div className="page-heading dashboard-heading">
        <div>
          <div className="kicker">{user.role.replace("_", " ")} DASHBOARD</div>
          <h1>Welcome, {user.name}</h1>
          <p className="muted">Manage your care and activity.</p>
        </div>
        <button className="btn secondary" onClick={logout}>
          <LogOut size={17} /> Sign out
        </button>
      </div>
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              setTab(t);
              setSelected(null);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <FormError error={error} />
      {!data && paths[tab] && !error && <p role="status">Loading…</p>}
      {tab === "Appointments" && (
        <>
          <div className="section-head">
            <h2>Appointments</h2>
            {patient && (
              <Link className="btn" to="/care/doctors">
                <Plus size={17} /> Book visit
              </Link>
            )}
          </div>
          {data?.length === 0 && <p className="empty">No appointments yet.</p>}
          {data?.map((v) => (
            <article className="list-card" key={v.id}>
              <div>
                <span className="badge">{v.status}</span>
                <h3>{patient ? v.provider.name : v.patient.name}</h3>
                <p>
                  {new Date(v.slot.startsAt).toLocaleString()} ·{" "}
                  {v.mode.replace("_", " ")}
                </p>
              </div>
              <div className="actions">
                {v.status === "BOOKED" && (
                  <>
                    <button
                      className="btn secondary"
                      onClick={() => setModal({ type: "chat", visit: v })}
                    >
                      <MessageCircle size={16} /> Consult
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() =>
                        setSelected(selected === v.id ? null : v.id)
                      }
                    >
                      Reschedule
                    </button>
                    <button
                      className="plain"
                      onClick={() =>
                        action("/appointments/" + v.id, {
                          action: "cancel",
                        }).catch((e) => toast(e.message))
                      }
                    >
                      Cancel
                    </button>
                    {!patient && !admin && (
                      <button
                        className="plain"
                        onClick={() =>
                          action("/appointments/" + v.id, {
                            action: "complete",
                          }).catch((e) => toast(e.message))
                        }
                      >
                        Complete
                      </button>
                    )}
                  </>
                )}
              </div>
              {selected === v.id && (
                <Reschedule
                  visit={v}
                  done={() => {
                    setSelected(null);
                    reload();
                  }}
                />
              )}
            </article>
          ))}
          {!patient &&
            !admin &&
            ["DOCTOR", "DENTIST", "THERAPIST"].includes(user.role) && (
              <>
                <ActionForm
                  title="Add availability"
                  fields={[
                    {
                      name: "time",
                      label: "Start time",
                      type: "datetime-local",
                    },
                  ]}
                  onSubmit={(f) =>
                    post("/availability", {
                      startsAt: new Date(f.time).toISOString(),
                    })
                  }
                  after={() => toast("Availability added.")}
                />
                <ActionForm
                  title="Write clinical record"
                  fields={[
                    { name: "appointmentId", label: "Appointment ID" },
                    {
                      name: "type",
                      label: "Record type",
                      options: ["PRESCRIPTION", "REPORT", "HISTORY"],
                    },
                    { name: "title", label: "Title" },
                    { name: "notes", label: "Notes", type: "textarea" },
                  ]}
                  onSubmit={(f) => post("/clinical-records", f)}
                  after={() => toast("Record saved.")}
                />
              </>
            )}
        </>
      )}
      {tab === "Records" && (
        <>
          <h2>Medical records</h2>
          {data?.map((r) => (
            <article className="list-card" key={r.id}>
              <div>
                <span className="badge">{r.type}</span>
                <h3>{r.title}</h3>
                <p>{r.notes}</p>
                <small>ID {r.id}</small>
              </div>
              {r.mime && (
                <a
                  className="btn secondary"
                  href={"/api/records/" + r.id + "/file"}
                >
                  Download file
                </a>
              )}
            </article>
          ))}
          {patient && (
            <>
              <form
                className="panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  try {
                    await api("/records", { method: "POST", body: f });
                    toast("Record saved.");
                    e.target.reset();
                    reload();
                  } catch (err) {
                    toast(err.message);
                  }
                }}
              >
                <h3>Add a record</h3>
                <label>
                  Title
                  <input name="title" required />
                </label>
                <label>
                  Type
                  <select name="type">
                    {["REPORT", "PRESCRIPTION", "ALLERGY", "HISTORY"].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Notes
                  <textarea name="notes" />
                </label>
                <label>
                  Private file (PDF, PNG, JPEG)
                  <input
                    name="file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                  />
                </label>
                <button className="btn">Upload securely</button>
              </form>
              <ActionForm
                title="Share a record with consent"
                fields={[
                  { name: "record", label: "Record ID" },
                  { name: "recipient", label: "Provider ID" },
                ]}
                onSubmit={(f) =>
                  post("/records/" + f.record + "/consent", {
                    recipientId: f.recipient,
                  })
                }
                after={() => toast("Consent granted.")}
              />
              <ActionForm
                title="Revoke consent"
                fields={[
                  { name: "record", label: "Record ID" },
                  { name: "recipient", label: "Provider ID" },
                ]}
                onSubmit={(f) =>
                  api("/records/" + f.record + "/consent/" + f.recipient, {
                    method: "DELETE",
                  })
                }
                after={() => toast("Consent revoked.")}
              />
            </>
          )}
        </>
      )}
      {tab === "Wellness" && (
        <>
          <ActionForm
            title="Mood check-in"
            fields={[
              {
                name: "score",
                label: "How are you feeling? 1 is low, 5 is great",
                options: ["1", "2", "3", "4", "5"],
              },
              {
                name: "text",
                label: "Private journal",
                type: "textarea",
                required: false,
              },
            ]}
            onSubmit={(f) =>
              post("/wellness", { score: Number(f.score), text: f.text })
            }
            after={() => {
              toast("Check-in saved.");
              reload();
            }}
          />
          <div className="panel">
            <h3>Recent check-ins</h3>
            {data?.moods.map((m) => (
              <p key={m.id}>
                {new Date(m.createdAt).toLocaleDateString()} · {m.score}/5
              </p>
            ))}
            {data?.journals.map((j) => (
              <p key={j.id}>{j.text}</p>
            ))}
            <h3>Take a quiet moment</h3>
            <p>
              Try a comfortable seated breathing exercise. Stop if it feels
              uncomfortable.
            </p>
            <Link className="text-link" to="/care/mental">
              Find a therapist <ArrowRight size={16} />
            </Link>
          </div>
        </>
      )}
      {tab === "Orders" && (
        <>
          <h2>Orders</h2>
          {data?.map((o) => (
            <article className="list-card" key={o.id}>
              <div>
                <span className="badge">{o.status}</span>
                <h3>
                  {o.items
                    .map((i) => i.product.name + " × " + i.quantity)
                    .join(", ")}
                </h3>
                <p>
                  {money(o.total)} · {o.invoice?.status}
                </p>
              </div>
              <div className="actions">
                {patient && o.invoice?.status === "UNPAID" && (
                  <button
                    className="btn"
                    onClick={async () => {
                      try {
                        toast(await payInvoice(o.invoice.id));
                        reload();
                      } catch (e) {
                        toast(e.message);
                      }
                    }}
                  >
                    Test payment
                  </button>
                )}
                {["PHARMACIST", "ADMIN"].includes(user.role) &&
                  o.status === "PENDING_REVIEW" &&
                  ["APPROVED", "REJECTED"].map((status) => (
                    <button
                      key={status}
                      className="btn secondary"
                      onClick={() =>
                        action("/orders/" + o.id + "/review", { status }).catch(
                          (e) => toast(e.message),
                        )
                      }
                    >
                      {status}
                    </button>
                  ))}
              </div>
            </article>
          ))}
          {patient && (
            <Link className="btn secondary" to="/care/pharmacy">
              Browse products
            </Link>
          )}
        </>
      )}
      {tab === "Lab tests" && (
        <>
          <h2>Lab bookings</h2>
          {data?.map((b) => (
            <article className="list-card" key={b.id}>
              <div>
                <h3>{b.test.name}</h3>
                <p>
                  {b.status} · {new Date(b.scheduledAt).toLocaleString()}
                </p>
              </div>
              {patient && b.invoice?.status === "UNPAID" && (
                <button
                  className="btn"
                  onClick={async () => {
                    try {
                      toast(await payInvoice(b.invoice.id));
                      reload();
                    } catch (e) {
                      toast(e.message);
                    }
                  }}
                >
                  Test payment
                </button>
              )}
              {user.role === "LAB_TECH" && (
                <button
                  className="btn"
                  onClick={() =>
                    action("/labs/bookings/" + b.id, {
                      status: "COMPLETE",
                    }).catch((e) => toast(e.message))
                  }
                >
                  Complete
                </button>
              )}
            </article>
          ))}
          <Link className="btn secondary" to="/care/labs">
            Browse tests
          </Link>
        </>
      )}
      {tab === "Notifications" && (
        <div className="panel">
          <h2>Notifications</h2>
          {data?.map((n) => (
            <p key={n.id}>{n.text}</p>
          ))}
          <button
            className="btn secondary"
            onClick={async () => {
              await post("/notifications/read");
              reload();
            }}
          >
            Mark as read
          </button>
        </div>
      )}
      {tab === "Profile" && (
        <>
          <ActionForm
            title="Edit profile"
            fields={[
              { name: "name", label: "Name", value: user.name },
              { name: "bio", label: "Bio", value: user.bio, required: false },
            ]}
            onSubmit={async (f) => setUser(await patch("/me", f))}
            after={() => toast("Profile updated.")}
          />
        </>
      )}
      {tab === "Overview" && data && (
        <>
          <div className="stat-grid">
            {[
              ["Users", data.users.length],
              ["Appointments", data.appointments],
              ["Orders", data.orders],
              ["Tickets", data.tickets.length],
            ].map(([k, v]) => (
              <div className="panel" key={k}>
                <p>{k}</p>
                <h2>{v}</h2>
              </div>
            ))}
          </div>
          <h2>User management</h2>
          {data.users.map((u) => (
            <div className="list-card" key={u.id}>
              <span>
                {u.name} · {u.role}
              </span>
              {u.id !== user.id && (
                <select
                  aria-label={"Role for " + u.name}
                  value={u.role}
                  onChange={(e) =>
                    action("/admin/users/" + u.id, {
                      role: e.target.value,
                    }).catch((e) => toast(e.message))
                  }
                >
                  {[
                    "PATIENT",
                    "DOCTOR",
                    "THERAPIST",
                    "DENTIST",
                    "PHARMACIST",
                    "LAB_TECH",
                    "RECEPTIONIST",
                    "ADMIN",
                  ].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </>
      )}
      {tab === "Inventory" &&
        data?.inventory.map((p) => (
          <ActionForm
            key={p.id}
            title={p.name}
            fields={[
              { name: "stock", label: "Stock", type: "number", value: p.stock },
              {
                name: "price",
                label: "Price in paise",
                type: "number",
                value: p.price,
              },
            ]}
            onSubmit={(f) =>
              action("/admin/products/" + p.id, {
                stock: Number(f.stock),
                price: Number(f.price),
              })
            }
          />
        ))}
      {tab === "Content" && (
        <>
          <ActionForm
            title="Add health article"
            fields={[
              { name: "title", label: "Title" },
              { name: "category", label: "Category" },
              { name: "summary", label: "Summary" },
              { name: "body", label: "Body", type: "textarea" },
              { name: "sourceUrl", label: "Verified source URL", type: "url" },
            ]}
            onSubmit={(f) => post("/admin/articles", f)}
            after={() => {
              toast("Draft created.");
              reload();
            }}
          />
          {data?.articles.map((a) => (
            <div className="list-card" key={a.id}>
              <span>{a.title}</span>
              <button
                className="btn secondary"
                onClick={() =>
                  action("/admin/articles/" + a.id, {
                    published: !a.published,
                  }).catch((e) => toast(e.message))
                }
              >
                {a.published ? "Unpublish" : "Publish"}
              </button>
            </div>
          ))}
        </>
      )}
      {tab === "Support" &&
        data?.map((t) => (
          <div className="list-card" key={t.id}>
            <div>
              <h3>{t.subject}</h3>
              <p>
                {t.message} · {t.status}
              </p>
            </div>
            <button
              className="btn secondary"
              onClick={() =>
                action("/support/" + t.id, {
                  status: t.status === "OPEN" ? "CLOSED" : "OPEN",
                }).catch((e) => toast(e.message))
              }
            >
              Toggle status
            </button>
          </div>
        ))}
      {tab === "Beds" && (
        <>
          {data?.map((b) => (
            <div className="list-card" key={b.id}>
              <span>
                {b.label} · {b.ward} · {b.occupied ? "Occupied" : "Available"}
              </span>
              <small>{b.id}</small>
            </div>
          ))}
          <ActionForm
            title="Admit patient"
            fields={[
              { name: "bedId", label: "Bed ID" },
              { name: "patientId", label: "Patient ID" },
            ]}
            onSubmit={(f) => post("/admissions", f)}
            after={() => {
              toast("Admission created.");
              reload();
            }}
          />
          <ActionForm
            title="Discharge patient"
            fields={[{ name: "id", label: "Admission ID" }]}
            onSubmit={(f) => patch("/admissions/" + f.id + "/discharge", {})}
            after={() => {
              toast("Discharged.");
              reload();
            }}
          />
        </>
      )}
    </div>
  );
}
function Reschedule({ visit, done }) {
  const { toast } = useApp();
  const { data, error } = useLoad("/providers/" + visit.providerId + "/slots");
  return (
    <form
      className="inline-form"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await patch("/appointments/" + visit.id, {
            action: "reschedule",
            slotId: new FormData(e.target).get("slot"),
          });
          toast("Appointment rescheduled.");
          done();
        } catch (e) {
          toast(e.message);
        }
      }}
    >
      <label>
        New time
        <select name="slot" required>
          <option value="">Select time</option>
          {data?.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.startsAt).toLocaleString()}
            </option>
          ))}
        </select>
      </label>
      <FormError error={error} />
      <button className="btn">Confirm</button>
    </form>
  );
}
export function Support() {
  const { user, setModal, toast } = useApp();
  const { data, error, reload } = useLoad(user ? "/support" : null);
  return (
    <div className="page">
      <div className="page-heading">
        <div className="kicker">HELP CENTRE</div>
        <h1>How can we help?</h1>
        <p className="muted">Find answers and contact the support team.</p>
      </div>
      <div className="panel">
        <h2>Frequently asked questions</h2>
        <details>
          <summary>How do I book a visit?</summary>
          <p>
            Find a doctor, choose an available time and confirm your booking.
          </p>
        </details>
        <details>
          <summary>Who can see my records?</summary>
          <p>
            Only you and recipients you explicitly authorize can access your
            shared records.
          </p>
        </details>
      </div>
      {user ? (
        <>
          <ActionForm
            title="Open a support ticket or give feedback"
            fields={[
              { name: "subject", label: "Subject" },
              { name: "message", label: "Message", type: "textarea" },
            ]}
            onSubmit={(f) => post("/support", f)}
            after={() => {
              toast("Ticket submitted.");
              reload();
            }}
            button="Submit ticket"
          />
          <FormError error={error} />
          {data?.map((t) => (
            <div className="list-card" key={t.id}>
              <span>{t.subject}</span>
              <span className="badge">{t.status}</span>
            </div>
          ))}
        </>
      ) : (
        <button className="btn" onClick={() => setModal({ type: "auth" })}>
          Sign in to contact support
        </button>
      )}
    </div>
  );
}
