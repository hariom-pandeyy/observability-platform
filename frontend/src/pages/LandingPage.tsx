import { useNavigate } from "react-router-dom";
import "./LandingPage.css";

function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="landing">
      <nav className="navbar">
        <h2>
          Observability<span>Pro</span>
        </h2>

        <button onClick={() => navigate("/dashboard")}>
          Open Dashboard
        </button>
      </nav>

      <section className="hero">
        <p className="badge">
  Modern Observability Platform
</p>
        <h1>
          Monitor Every App, API, and Incident in One Place
        </h1>

        <p className="hero-text">
          Track uptime, latency, incidents, logs, alerts, and analytics with a
          beautiful real-time dashboard built for modern web apps.
        </p>

        <div className="hero-buttons">
          <button onClick={() => navigate("/dashboard")}>
            Get Started
          </button>
          <button
  className="outline"
  onClick={() => {
    document.querySelector(".highlights")?.scrollIntoView({
      behavior: "smooth",
    });
  }}
>
  See Features
</button>
        </div>

        <div className="dashboard-preview">
  <div className="stats-row">
    <div className="stat-card">
      <h4>Uptime</h4>
      <h2>99.98%</h2>
    </div>

    <div className="stat-card">
      <h4>Monitors</h4>
      <h2>12</h2>
    </div>

    <div className="stat-card">
      <h4>Incidents</h4>
      <h2>2</h2>
    </div>

    <div className="stat-card">
      <h4>Response Time</h4>
      <h2>245ms</h2>
    </div>
  </div>

  <div className="preview-bottom">
    <div className="mini-chart">
      <h4>Response Time Trend</h4>
      <div className="bars">
        <span></span><span></span><span></span><span></span><span></span>
      </div>
    </div>

    <div className="status-table">
      <h4>Recent Checks</h4>
      <p><span className="dot up"></span> google.com <b>UP</b></p>
      <p><span className="dot up"></span> api.app.com <b>UP</b></p>
      <p><span className="dot down"></span> demo.site.com <b>DOWN</b></p>
    </div>
  </div>
</div>
      </section>

      <section className="cards">
        <div className="card purple">
          <h3>Realtime Monitoring</h3>
          <p>Check website uptime and API health continuously.</p>
        </div>

        <div className="card blue">
          <h3>Incident Management</h3>
          <p>Create and resolve incidents automatically.</p>
        </div>

        <div className="card green">
          <h3>Analytics Dashboard</h3>
          <p>Visualize response time, uptime, and performance trends.</p>
        </div>

        <div className="card orange">
          <h3>Email Alerts</h3>
          <p>Get notified when your website goes down or recovers.</p>
        </div>
      </section>

      <section className="tech-stack">
  <h2>Built With Modern Technologies</h2>

  <div className="tech-grid">
    <div>React</div>
    <div>TypeScript</div>
    <div>Node.js</div>
    <div>Express</div>
    <div>PostgreSQL</div>
    <div>JWT Auth</div>
    <div>Neon DB</div>
    <div>Render</div>
  </div>
  <section className="highlights">
  <h2>Project Highlights</h2>

  <div className="highlight-grid">
    <div>
      <h3>Real-Time Monitoring</h3>
      <p>Continuously checks websites and APIs for uptime.</p>
    </div>

    <div>
      <h3>Incident Management</h3>
      <p>Automatic incident creation and resolution tracking.</p>
    </div>

    <div>
      <h3>Email Alerts</h3>
      <p>Instant notifications when monitors go DOWN or recover.</p>
    </div>

    <div>
      <h3>Analytics Dashboard</h3>
      <p>Track uptime, latency and performance trends.</p>
    </div>

    <div>
      <h3>JWT Authentication</h3>
      <p>Secure user accounts and protected APIs.</p>
    </div>

    <div>
      <h3>Public Status Page</h3>
      <p>Share service status with customers and teams.</p>
    </div>
  </div>
</section>
</section>

      <section className="pricing">
        <h2>Simple Pricing</h2>
        <div className="price-card">
          <h3>Free Plan</h3>
          <h1>₹0</h1>
          <p>Perfect for students and personal projects.</p>
          <button onClick={() => navigate("/dashboard")}>
            Start Free
          </button>
        </div>
      </section>

      <footer>
        <h2>
          Observability<span>Pro</span>
        </h2>
        <p>Built for developers who care about uptime.</p>
      </footer>
    </div>
  );
}

export default LandingPage;