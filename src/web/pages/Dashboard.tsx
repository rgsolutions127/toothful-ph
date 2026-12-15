import { Link } from "react-router-dom";
import { fmtDate, fmtTime, fullName } from "../format";
import { Avatar, Card, Empty, Icon, PageHeader, useApi } from "../ui";
import { InstallCard } from "../ui/pwa";

interface Dash {
  today: string;
  appointments: { id: number; starts_at: string; duration_min: number; procedure: string | null; status: string; patient_id: number; first_name: string; last_name: string }[];
  counts: { recallDue: number; newLeads: number; needsReply: number; lowStock: number; expiringSoon: number; patients: number };
}

/** Status = one icon and one color. The word is for screen readers only. */
const STATUS: Record<string, { color: string; icon: string; label: string }> = {
  booked: { color: "var(--blue)", icon: "clock", label: "Booked" },
  confirmed: { color: "var(--teal)", icon: "check", label: "Confirmed" },
  done: { color: "var(--green)", icon: "checkCircle", label: "Done" },
  no_show: { color: "var(--red)", icon: "noShow", label: "No-show" },
  cancelled: { color: "var(--muted)", icon: "close", label: "Cancelled" },
};

/** Day ring: fills as appointments are marked done. The signature of the Today screen. */
function DayRing({ done, total }: { done: number; total: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const part = total > 0 ? done / total : 0;
  return (
    <svg className="day-ring" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`${done} of ${total} appointments done`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--teal-soft)" strokeWidth="8" />
      {part > 0 && (
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--teal)" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${c * part} ${c}`} transform="rotate(-90 32 32)" className="day-ring-fill" />
      )}
      <text x="32" y="37" textAnchor="middle" className="day-ring-n">{done}/{total}</text>
    </svg>
  );
}

export default function Dashboard() {
  const { data } = useApi<Dash>("/dashboard");
  if (!data) return <div className="muted"><span className="spinner" style={{ color: "var(--teal)" }} aria-label="Loading" /></div>;
  const c = data.counts;
  // Only what needs action. No count = no tile.
  const todo = [
    { n: c.needsReply, label: "Reply to chats", to: "/inbox", icon: "inbox", tone: "red" },
    { n: c.newLeads, label: "New leads", to: "/leads", icon: "leads", tone: "blue" },
    { n: c.recallDue, label: "Recall due", to: "/patients?status=recall_due", icon: "recall", tone: "teal" },
    { n: c.lowStock + c.expiringSoon, label: "Low or expiring stock", to: "/inventory", icon: "inventory", tone: "amber" },
  ].filter((t) => t.n > 0);
  const active = data.appointments.filter((a) => a.status !== "cancelled");
  const done = active.filter((a) => a.status === "done").length;
  const now = Date.now();
  const open = active.filter((a) => a.status === "booked" || a.status === "confirmed");
  const next = open.find((a) => Date.parse(a.starts_at) + a.duration_min * 60_000 > now) ?? open[0];
  const rest = data.appointments.filter((a) => a !== next);
  return (
    <>
      <div className="today-head">
        <PageHeader title="Today" sub={fmtDate(data.today)} />
        {active.length > 0 && <DayRing done={done} total={active.length} />}
      </div>
      <InstallCard />
      <div className="today-grid">
        <div className="today-todo">
          {todo.length > 0 ? (
            <div className="todo-tiles">
              {todo.map((t) => (
                <Link key={t.to} to={t.to} className={`todo-tile ${t.tone}`} aria-label={`${t.label}: ${t.n}`} title={t.label}>
                  <Icon name={t.icon} size={22} />
                  <span className="todo-tile-n">{t.n}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="all-clear"><Icon name="check" size={18} strokeWidth={2.4} /> All done</div>
          )}
        </div>
        <div className="today-agenda">
          {next && (
            <Link to={`/calendar?date=${data.today}&open=${next.id}`} className="next-card" aria-label={`Next patient: ${fullName(next)}, ${fmtTime(next.starts_at)}`}>
              <Avatar name={fullName(next)} size={48} />
              <span className="next-main">
                <span className="next-who">{fullName(next)}</span>
                <span className="next-what"><Icon name="clock" size={15} /> {fmtTime(next.starts_at)}{next.procedure ? ` · ${next.procedure}` : ""}</span>
              </span>
              <Icon name="chevron" size={18} />
            </Link>
          )}
          {data.appointments.length === 0 ? (
            <Card><Empty title="No appointments" icon="calendar" /></Card>
          ) : rest.length > 0 && (
            <div className="cell-list agenda">
              {rest.map((a) => {
                const st = STATUS[a.status] ?? { color: "var(--muted)", icon: "more", label: a.status };
                return (
                  <Link key={a.id} to={`/calendar?date=${data.today}&open=${a.id}`} className={`agenda-row st-${a.status}`}>
                    <span className="agenda-time">{fmtTime(a.starts_at)}</span>
                    <span className="agenda-st" style={{ color: st.color }} title={st.label}>
                      <Icon name={st.icon} size={20} strokeWidth={2.2} />
                      <span className="sr-only">{st.label}</span>
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <div className="agenda-who">{fullName(a)}</div>
                      {a.procedure && <div className="agenda-what">{a.procedure}</div>}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
          <Link to="/calendar" className="see-all"><Icon name="calendar" size={18} /> Calendar <Icon name="chevron" size={14} /></Link>
        </div>
      </div>
    </>
  );
}
