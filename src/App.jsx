import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';

function WaterCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;

    function resize() {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    const GOLD   = '#C9A84C';
    const GOLDLT = '#E8C97A';
    const WHITE  = 'rgba(255,255,255,0.9)';

    // Build traces relative to chip position (cx, cy)
    // Each trace = array of {x1,y1,x2,y2} segments
    function buildTraces(W, H) {
      const cx = W / 2;
      const cy = H * 0.72; // chip sits in lower portion, logo above
      const traces = [];

      const add = (segs, color, speed, delay) =>
        traces.push({ segs, color, speed, delay });

      // Scale factor so traces fill the screen
      const sx = W * 0.44;  // how far left/right traces reach
      const sy = H * 0.35;  // how far up traces reach

      // ── LEFT traces ──────────────────────────────────────────────
      // Each entry: array of relative [x1,y1, x2,y2] offsets from chip center
      const leftDefs = [
        { path:[[-30,-60, -30,-sy*0.3], [-30,-sy*0.3, -sx*0.5,-sy*0.3], [-sx*0.5,-sy*0.3, -sx,-sy*0.3]], color:GOLD,   speed:80, delay:0.0 },
        { path:[[-30,-40, -30,-sy*0.5], [-30,-sy*0.5, -sx*0.35,-sy*0.5], [-sx*0.35,-sy*0.5, -sx*0.35,-sy*0.7], [-sx*0.35,-sy*0.7, -sx,-sy*0.7]], color:WHITE,  speed:70, delay:0.4 },
        { path:[[-30,-20, -sx*0.2,-20], [-sx*0.2,-20, -sx*0.2,-sy*0.15], [-sx*0.2,-sy*0.15, -sx,-sy*0.15]], color:GOLDLT,speed:90, delay:0.2 },
        { path:[[-30, 0,  -sx*0.3, 0],  [-sx*0.3, 0,  -sx*0.3, sy*0.1],  [-sx*0.3, sy*0.1,  -sx, sy*0.1]], color:WHITE,  speed:65, delay:0.7 },
        { path:[[-30, 20, -sx*0.15,20], [-sx*0.15,20, -sx*0.15,sy*0.2],  [-sx*0.15,sy*0.2,  -sx, sy*0.2]], color:GOLD,   speed:75, delay:0.5 },
        { path:[[-30, 40, -sx*0.4, 40], [-sx*0.4, 40, -sx*0.4, sy*0.35], [-sx*0.4, sy*0.35, -sx, sy*0.35]], color:GOLDLT,speed:85, delay:0.1 },
      ];

      // ── RIGHT traces (mirror x) ───────────────────────────────────
      const rightDefs = leftDefs.map(({ path, color, speed, delay }, i) => ({
        path: path.map(([x1,y1,x2,y2]) => [-x1,y1,-x2,y2]),
        color, speed, delay: delay + 0.15,
      }));

      // ── UP traces from chip top ───────────────────────────────────
      const upDefs = [
        { path:[[-18,-30, -18,-sy*0.6], [-18,-sy*0.6, -sx*0.1,-sy*0.6], [-sx*0.1,-sy*0.6, -sx*0.1,-sy]], color:GOLD,   speed:70, delay:0.3 },
        { path:[[ -6,-30,  -6,-sy*0.8]], color:WHITE,  speed:95, delay:0.0 },
        { path:[[  6,-30,   6,-sy*0.8]], color:GOLDLT, speed:85, delay:0.2 },
        { path:[[ 18,-30,  18,-sy*0.6], [ 18,-sy*0.6,  sx*0.1,-sy*0.6], [ sx*0.1,-sy*0.6,  sx*0.1,-sy]], color:GOLD,   speed:70, delay:0.5 },
      ];

      [...leftDefs, ...rightDefs, ...upDefs].forEach(({ path, color, speed, delay }) => {
        const segs = path.map(([x1o,y1o,x2o,y2o]) => ({
          x1: cx+x1o, y1: cy+y1o, x2: cx+x2o, y2: cy+y2o,
        }));
        add(segs, color, speed, delay);
      });

      return { traces, cx, cy };
    }

    function traceLen(segs) {
      return segs.reduce((s, seg) => {
        const dx = seg.x2-seg.x1, dy = seg.y2-seg.y1;
        return s + Math.sqrt(dx*dx+dy*dy);
      }, 0);
    }

    function pointAt(segs, d) {
      let rem = d;
      for (const seg of segs) {
        const dx = seg.x2-seg.x1, dy = seg.y2-seg.y1;
        const len = Math.sqrt(dx*dx+dy*dy);
        if (rem <= len) return { x: seg.x1+dx*(rem/len), y: seg.y1+dy*(rem/len) };
        rem -= len;
      }
      const last = segs[segs.length-1];
      return { x: last.x2, y: last.y2 };
    }

    let built = null;
    let lastW = 0, lastH = 0;

    function draw(ts) {
      const W = canvas.width, H = canvas.height;
      if (!built || W !== lastW || H !== lastH) {
        built = buildTraces(W, H);
        lastW = W; lastH = H;
      }
      const { traces, cx, cy } = built;
      const t = ts / 1000;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#1e2235';
      ctx.fillRect(0, 0, W, H);

      // Center glow behind chip
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 200);
      rg.addColorStop(0,   'rgba(201,168,76,0.18)');
      rg.addColorStop(1,   'rgba(30,34,53,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // ── Draw all traces ─────────────────────────────────────────
      traces.forEach(tr => {
        const total = traceLen(tr.segs);
        const cycle = total + tr.speed * 1.5;
        const pos   = (t * tr.speed + tr.delay * tr.speed) % cycle;

        // Dim base line
        tr.segs.forEach(s => {
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.strokeStyle = tr.color === WHITE ? 'rgba(255,255,255,0.15)' : tr.color + '35';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Terminal dot
          ctx.beginPath();
          ctx.arc(s.x2, s.y2, 4, 0, Math.PI*2);
          ctx.fillStyle = tr.color === WHITE ? 'rgba(255,255,255,0.25)' : tr.color + '55';
          ctx.fill();
        });

        // Glowing pulse travelling along trace
        if (pos < total) {
          // Lit portion up to pulse head
          let rem = pos;
          ctx.beginPath();
          let started = false;
          for (const s of tr.segs) {
            const dx = s.x2-s.x1, dy = s.y2-s.y1;
            const sLen = Math.sqrt(dx*dx+dy*dy);
            if (!started) { ctx.moveTo(s.x1, s.y1); started = true; }
            if (rem <= 0) break;
            if (rem >= sLen) { ctx.lineTo(s.x2, s.y2); rem -= sLen; }
            else { ctx.lineTo(s.x1+dx*(rem/sLen), s.y1+dy*(rem/sLen)); rem = 0; }
          }
          ctx.strokeStyle = tr.color === WHITE ? 'rgba(255,255,255,0.9)' : tr.color;
          ctx.lineWidth = 3;
          ctx.shadowColor = tr.color === WHITE ? '#ffffff' : tr.color;
          ctx.shadowBlur  = 14;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Bright head dot
          const head = pointAt(tr.segs, pos);
          const hg = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 20);
          hg.addColorStop(0,   tr.color === WHITE ? 'rgba(255,255,255,1)' : tr.color);
          hg.addColorStop(0.4, tr.color === WHITE ? 'rgba(255,255,255,0.4)' : tr.color+'88');
          hg.addColorStop(1,   'rgba(0,0,0,0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 20, 0, Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(head.x, head.y, 3.5, 0, Math.PI*2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }
      });

      // ── Central chip ────────────────────────────────────────────
      const cs = 36; // chip half-size
      const pulse = 0.6 + 0.4 * Math.sin(t * 2.5);

      // Outer glow
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 3);
      cg.addColorStop(0,   `rgba(201,168,76,${0.4*pulse})`);
      cg.addColorStop(1,   'rgba(201,168,76,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, cy, cs*3, 0, Math.PI*2); ctx.fill();

      // Chip body
      ctx.fillStyle = '#2B2D42';
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = GOLD;
      ctx.shadowBlur  = 16 * pulse;
      ctx.beginPath();
      ctx.roundRect(cx-cs, cy-cs, cs*2, cs*2, 5);
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner grid
      ctx.strokeStyle = 'rgba(201,168,76,0.35)';
      ctx.lineWidth = 1;
      [-12, 0, 12].forEach(o => {
        ctx.beginPath(); ctx.moveTo(cx+o, cy-cs+6); ctx.lineTo(cx+o, cy+cs-6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx-cs+6, cy+o); ctx.lineTo(cx+cs-6, cy+o); ctx.stroke();
      });

      // Pins on left & right
      [-18, 0, 18].forEach(o => {
        [[-cs-12,-cs], [cs, cs+12]].forEach(([x1o, x2o]) => {
          ctx.beginPath();
          ctx.moveTo(cx+x1o, cy+o);
          ctx.lineTo(cx+x2o, cy+o);
          ctx.strokeStyle = GOLD;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        });
      });

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
}

function SplashScreen({ visible }) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-start overflow-hidden transition-opacity duration-700"
      style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? 'all' : 'none' }}
    >
      {/* Circuit canvas fills the whole screen */}
      <WaterCanvas />

      {/* Logo sits in the top 60% — chip is in the bottom 30% */}
      <div className="relative z-10 flex flex-col items-center mt-[12vh]">
        <img
          src="./src/assets/images/codp-logo.svg"
          alt="EDPS-Logo"
          className="splash-logo-in w-56 sm:w-72 mb-8 brightness-0 invert"
        />

        {/* Glowing status text */}
        <p
          className="text-sm font-semibold tracking-widest uppercase mb-4"
          style={{ color: '#C9A84C', textShadow: '0 0 12px rgba(201,168,76,0.9)' }}
        >
          Initializing System...
        </p>

        {/* Bouncing dots */}
        <div className="flex items-center gap-2">
          <div className="splash-dot-1 w-2 h-2 rounded-full" style={{ background: '#C9A84C', boxShadow: '0 0 8px #C9A84C' }} />
          <div className="splash-dot-2 w-2 h-2 rounded-full" style={{ background: '#C9A84C', boxShadow: '0 0 8px #C9A84C' }} />
          <div className="splash-dot-3 w-2 h-2 rounded-full" style={{ background: '#C9A84C', boxShadow: '0 0 8px #C9A84C' }} />
        </div>
      </div>
    </div>
  );
}
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/admin/Dashboard';
import Developers from './pages/Developers';
import './App.css';
import './index.css';
import Properties from './pages/Properties';
import Documents from './pages/Documents';
import Reports from './pages/Reports';
import Accounts from './pages/admin/Accounts';
import Employees from './pages/admin/Employees';
import Logs from './pages/admin/Logs';
import Supplies from './pages/admin/Supplies';
import Departments from './pages/admin/Departments';
import SetPassword from './pages/SetPassword';
import PasswordSuccess from './pages/PasswordSuccess';


function RequireAuth({ children, allowedRoles = [] }) {
  const userID = localStorage.getItem("userID");
  const userRole = localStorage.getItem("userRole");

  if (!userID) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    // Redirect to appropriate page based on role
    if (userRole === "documentViewer") {
      return <Navigate to="/documents" replace />;
    } else if (userRole === "propertyViewer") {
      return <Navigate to="/properties" replace />;
    } else {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}

function RequireAdmin({ children }) {
  const userID = localStorage.getItem("userID");
  const userRole = localStorage.getItem("userRole");
  const isAdmin = userRole === "admin" || userRole === "superadmin";

  if (!userID) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function RequireSuperAdmin({ children }) {
  const userID = localStorage.getItem("userID");
  const userRole = localStorage.getItem("userRole");
  const isSuperAdmin = userRole === "superadmin";

  if (!userID) {
    return <Navigate to="/login" replace />;
  }

  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function DashboardRouter() {
  const [userRole, setUserRole] = useState(localStorage.getItem("userRole"));
  const location = useLocation();

  // Update userRole when location changes (after login/logout)
  useEffect(() => {
    setUserRole(localStorage.getItem("userRole"));
  }, [location]);

  return (userRole === "admin" || userRole === "superadmin") ? <AdminDashboard key={userRole} /> : <Dashboard key={userRole} />;
}

function App() {
  const alreadyShown = sessionStorage.getItem('splashShown');
  const [splashMounted, setSplashMounted] = useState(!alreadyShown);
  const [splashVisible, setSplashVisible] = useState(!alreadyShown);

  useEffect(() => {
    if (alreadyShown) return;
    sessionStorage.setItem('splashShown', '1');
    const fadeTimer   = setTimeout(() => setSplashVisible(false), 1800);
    const unmountTimer = setTimeout(() => setSplashMounted(false), 2500);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(unmountTimer);
    };
  }, []);

  return (
    <>
      {splashMounted && <SplashScreen visible={splashVisible} />}
      <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/login" element={<Login />} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/password-success" element={<PasswordSuccess />} />
      
      {/* Dashboard - accessible to superadmin, admin, documentManager, propertyCustodian */}
      <Route path="/dashboard" element={
        <RequireAuth allowedRoles={["superadmin", "admin", "documentManager", "propertyCustodian"]}>
          <DashboardRouter />
        </RequireAuth>
      } />
      
      <Route path="/developers" element={<Developers />} />
      
      {/* Documents - accessible to superadmin, admin, documentManager, documentViewer */}
      <Route path="/documents" element={
        <RequireAuth allowedRoles={["superadmin", "admin", "documentManager", "documentViewer"]}>
          <Documents />
        </RequireAuth>
      } />
      
      {/* Properties - accessible to superadmin, admin, propertyCustodian, propertyViewer */}
      <Route path="/properties" element={
        <RequireAuth allowedRoles={["superadmin", "admin", "propertyCustodian", "propertyViewer"]}>
          <Properties />
        </RequireAuth>
      } />
      
      {/* Supplies - accessible to superadmin, admin, propertyCustodian, propertyViewer */}
      <Route path="/supplies" element={
        <RequireAuth allowedRoles={["superadmin", "admin", "propertyCustodian", "propertyViewer"]}>
          <Supplies />
        </RequireAuth>
      } />
      
      {/* Reports - accessible to all authenticated users */}
      <Route path="/reports" element={
        <RequireAuth>
          <Reports />
        </RequireAuth>
      } />
      
      {/* Admin pages - accessible to superadmin and admin */}
      <Route path="/accounts" element={<RequireAdmin><Accounts /></RequireAdmin>} />
      <Route path="/employees" element={<RequireAdmin><Employees /></RequireAdmin>} />
      <Route path="/logs" element={<RequireAdmin><Logs /></RequireAdmin>} />
      
      {/* Departments - accessible to superadmin only */}
      <Route path="/departments" element={<RequireSuperAdmin><Departments /></RequireSuperAdmin>} />
    </Routes>
    </>
  );
}

export default App;
