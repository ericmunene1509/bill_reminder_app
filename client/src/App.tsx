import { useState, useRef } from "react";
import BillList from "./components/bills/BillList";
import AddBill from "./components/bills/AddBill";
import DashboardOverview from "./components/dashboard/DashboardOverview";
import History from "./components/bills/History";
import LoginPage from "./components/auth/LoginPage";
import { useAuth } from "./components/auth/AuthContext";

type ViewType = "dashboard" | "add" | "bills" | "pending" | "history";

function App() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [highlightBillId, setHighlightBillId] = useState<number | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentView, setCurrentView] = useState<ViewType>("dashboard");
  const { user, isLoading, logout } = useAuth();

  const billListRef = useRef<{ scrollToBill: (id: number) => void } | null>(null);

  const bumpRefreshKey = () => setRefreshKey((k) => k + 1);

  const handlePayBill = (billId: number) => {
    setHighlightBillId(billId);
    setCurrentView("bills");
    setMobileMenuOpen(false);
    setTimeout(() => {
      const billElement = document.querySelector(`[data-bill-id="${billId}"]`);
      if (billElement) {
        billElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        billElement.classList.add('bill-highlight');
        setTimeout(() => {
          billElement.classList.remove('bill-highlight');
        }, 3000);
      }
    }, 100);
  };

  const navigateTo = (view: ViewType) => {
    setCurrentView(view);
    setMobileMenuOpen(false);
    // Scroll to top when changing views
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <div className="auth-container">
        <div className="loading-spinner">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage onLoginSuccess={() => { }} />
      </>
    );
  }

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        className="mobile-menu-btn"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle menu"
      >
        {mobileMenuOpen ? '✕' : '☰'}
      </button>

      {/* Mobile Navigation Menu */}
      <div className={`mobile-nav ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-nav-header">
          <span>Menu</span>
          <button onClick={() => setMobileMenuOpen(false)}>✕</button>
        </div>
        <nav className="mobile-nav-links">
          <button onClick={() => navigateTo("dashboard")} className={currentView === "dashboard" ? "active" : ""}>
            📊 Dashboard
          </button>
          <button onClick={() => navigateTo("add")} className={currentView === "add" ? "active" : ""}>
            ➕ New Bill
          </button>
          <button onClick={() => navigateTo("bills")} className={currentView === "bills" ? "active" : ""}>
            📋 All Bills
          </button>
          <button onClick={() => navigateTo("pending")} className={currentView === "pending" ? "active" : ""}>
            ⏳ Pending Bills
          </button>
          <button onClick={() => navigateTo("history")} className={currentView === "history" ? "active" : ""}>
            ✅ History
          </button>
          <hr />
          <button onClick={() => { setDarkMode(!darkMode); }}>
            {darkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
          <button onClick={() => { logout(); setMobileMenuOpen(false); }}>
            🚪 Sign Out
          </button>
        </nav>
      </div>

      {/* Sliding Settings Menu */}
      <div className={`settings-overlay ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} />
      <aside className={`settings-menu ${menuOpen ? 'open' : ''}`}>
        <div className="settings-menu-header">
          <h2>⚙️ Settings</h2>
          <button className="settings-close-btn" onClick={() => setMenuOpen(false)}>×</button>
        </div>
        <div className="settings-menu-content">
          <div className="settings-section">
            <h3>Account</h3>
            <div className="user-info">
              <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
              <div className="user-details">
                <p className="user-name">{user.name}</p>
                <p className="user-email">{user.email}</p>
              </div>
            </div>
            <button className="logout-btn" onClick={logout}>
              🚪 Sign Out
            </button>
          </div>
          <div className="settings-section">
            <h3>Quick Links</h3>
            <div className="settings-links">
              <button onClick={() => { navigateTo("dashboard"); setMenuOpen(false); }}>
                📊 Dashboard
              </button>
              <button onClick={() => { navigateTo("add"); setMenuOpen(false); }}>
                ➕ New Bill
              </button>
              <button onClick={() => { navigateTo("bills"); setMenuOpen(false); }}>
                📋 All Bills
              </button>
              <button onClick={() => { navigateTo("pending"); setMenuOpen(false); }}>
                ⏳ Pending
              </button>
              <button onClick={() => { navigateTo("history"); setMenuOpen(false); }}>
                ✅ History
              </button>
            </div>
          </div>
          <div className="settings-section">
            <h3>Categories</h3>
            <div className="category-list">
              <span className="category-tag">🏠 Utilities</span>
              <span className="category-tag">📱 Phone</span>
              <span className="category-tag">🏦 Loan</span>
              <span className="category-tag">💳 Credit Card</span>
              <span className="category-tag">📺 Streaming</span>
              <span className="category-tag">🌐 Internet</span>
              <span className="category-tag">🏥 Insurance</span>
              <span className="category-tag">📦 Other</span>
            </div>
          </div>
          <div className="settings-section">
            <h3>Appearance</h3>
            <div className="settings-option">
              <label>Dark Mode</label>
              <button
                className={`toggle-switch ${darkMode ? 'active' : ''}`}
                onClick={() => setDarkMode(!darkMode)}
              >
                <span className="toggle-slider" />
              </button>
            </div>
          </div>
          <div className="settings-section">
            <h3>About</h3>
            <p className="settings-about">Bill Reminder v1.0.0</p>
            <p className="settings-desc">Keep track of your bills and never miss a payment.</p>
          </div>
        </div>
      </aside>

      <div className={`app ${darkMode ? 'dark-mode' : ''}`}>
        <header className="app-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h1>Bill Reminder</h1>
              <p className="app-subtitle">
                Track upcoming bills, stay on top of due dates, and avoid late
                fees.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setMenuOpen(true)}
                style={{
                  background: darkMode ? '#374151' : '#f3f4f6',
                  border: 'none',
                  borderRadius: '50%',
                  width: '44px',
                  height: '44px',
                  cursor: 'pointer',
                  fontSize: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
                title="Settings"
              >
                ⚙️
              </button>
              <button
                onClick={() => setDarkMode(!darkMode)}
                style={{
                  background: darkMode ? '#374151' : '#f3f4f6',
                  border: 'none',
                  borderRadius: '50%',
                  width: '44px',
                  height: '44px',
                  cursor: 'pointer',
                  fontSize: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? '☀️' : '🌙'}
              </button>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="desktop-nav">
            <button
              className={`nav-tab ${currentView === "dashboard" ? "active" : ""}`}
              onClick={() => navigateTo("dashboard")}
            >
              📊 Dashboard
            </button>
            <button
              className={`nav-tab ${currentView === "add" ? "active" : ""}`}
              onClick={() => navigateTo("add")}
            >
              ➕ New Bill
            </button>
            <button
              className={`nav-tab ${currentView === "bills" ? "active" : ""}`}
              onClick={() => navigateTo("bills")}
            >
              📋 All Bills
            </button>
            <button
              className={`nav-tab ${currentView === "pending" ? "active" : ""}`}
              onClick={() => navigateTo("pending")}
            >
              ⏳ Pending
            </button>
            <button
              className={`nav-tab ${currentView === "history" ? "active" : ""}`}
              onClick={() => navigateTo("history")}
            >
              ✅ History
            </button>
          </nav>
        </header>

        {/* Dashboard View */}
        {currentView === "dashboard" && (
          <DashboardOverview onPayBill={handlePayBill} refreshKey={refreshKey} />
        )}

        {/* Main Content Area */}
        <main className="app-layout">
          {currentView === "add" && (
            <section className="card card-form">
              <h2>Add a new bill</h2>
              <AddBill onBillAdded={bumpRefreshKey} />
            </section>
          )}

          {(currentView === "bills" || currentView === "pending") && (
            <section className="card card-list">
              <div className="card-list-header">
                <h2>{currentView === "pending" ? "Pending Bills" : "All Bills"}</h2>
                <p className="card-list-caption">
                  {currentView === "pending"
                    ? "Bills waiting to be paid"
                    : "See what's coming up and how much you owe."}
                </p>
              </div>
              <BillList
                refreshKey={refreshKey}
                onBillsChanged={bumpRefreshKey}
                highlightBillId={highlightBillId}
                onHighlightDone={() => setHighlightBillId(null)}
                filter={currentView === "pending" ? "pending" : "all"}
              />
            </section>
          )}

          {currentView === "history" && (
            <History refreshKey={refreshKey} />
          )}
        </main>

        {/* Show Add Bill form below dashboard when on dashboard view */}
        {currentView === "dashboard" && (
          <>
            <main className="app-layout">
              <section className="card card-form">
                <h2>Add a new bill</h2>
                <AddBill onBillAdded={bumpRefreshKey} />
              </section>

              <section className="card card-list">
                <div className="card-list-header">
                  <h2>Your bills</h2>
                  <p className="card-list-caption">
                    See what's coming up and how much you owe.
                  </p>
                </div>
                <BillList
                  refreshKey={refreshKey}
                  onBillsChanged={bumpRefreshKey}
                  highlightBillId={highlightBillId}
                  onHighlightDone={() => setHighlightBillId(null)}
                />
              </section>
            </main>
            <History refreshKey={refreshKey} />
          </>
        )}
      </div>
    </>
  );
}

export default App;
