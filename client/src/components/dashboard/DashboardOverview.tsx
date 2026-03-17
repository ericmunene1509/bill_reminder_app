import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";

interface Bill {
  id?: number;
  Id?: number;
  Name: string;
  Amount: number;
  DueDate: string;
  TimeToPay?: string | null;
  NotificationMinutes?: number | null;
  Status?: string;
}

interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
}

function StatCard({ label, value, helper }: StatCardProps) {
  return (
    <div className="dash-card">
      <p className="dash-card-label">{label}</p>
      <p className="dash-card-value">{value}</p>
      {helper && <p className="dash-card-helper">{helper}</p>}
    </div>
  );
}

interface DashboardOverviewProps {
  onPayBill?: (billId: number) => void;
  refreshKey?: number;
}

export default function DashboardOverview({ onPayBill, refreshKey }: DashboardOverviewProps) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [activeNotification, setActiveNotification] = useState<Bill | null>(null);
  const [dismissedNotifications, setDismissedNotifications] = useState<Set<number>>(new Set());

  // Socket.IO connection for real-time updates
  useEffect(() => {
    const socket = io("http://localhost:5000");

    socket.on("connect", () => {
      console.log("Connected to server via socket");
    });

    socket.on("bill-added", (newBill: Bill) => {
      console.log("Bill added via socket:", newBill);
      setBills(prev => [...prev, newBill]);
    });

    socket.on("bill-updated", (updatedBill: Bill) => {
      console.log("Bill updated via socket:", updatedBill);
      setBills(prev => prev.map(b => (b.Id ?? b.id) === (updatedBill.Id ?? updatedBill.id) ? updatedBill : b));
    });

    socket.on("bill-deleted", ({ id }: { id: number }) => {
      console.log("Bill deleted via socket:", id);
      setBills(prev => prev.filter(b => (b.Id ?? b.id) !== id));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Check for urgent bills and show notification based on remind me period
  useEffect(() => {
    const checkForUrgentBills = () => {
      const now = new Date();

      for (const bill of bills) {
        const billId = bill.Id ?? bill.id;
        if (!billId) continue;

        // Skip if already dismissed
        if (dismissedNotifications.has(billId)) continue;

        const dueDate = new Date(bill.DueDate);

        // If due date includes time, use it; otherwise use end of day
        let dueTime: Date;
        if (bill.TimeToPay) {
          const [hours, minutes] = bill.TimeToPay.split(':');
          dueTime = new Date(dueDate);
          dueTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        } else {
          dueTime = new Date(dueDate);
          dueTime.setHours(23, 59, 59, 999);
        }

        const notificationMinutes = bill.NotificationMinutes || 60; // Default to 1 hour before
        const notificationTime = new Date(dueTime.getTime() - notificationMinutes * 60 * 1000);

        // Check if we're past the notification time OR overdue
        if (now >= notificationTime) {
          setActiveNotification(bill);
          console.log("Showing notification for bill:", bill.Name, "Due:", dueTime, "Now:", now, "Notification time:", notificationTime);
          return;
        }
      }
    };

    // Check immediately on mount and then every 30 seconds
    checkForUrgentBills();
    const interval = setInterval(checkForUrgentBills, 30000);

    return () => clearInterval(interval);
  }, [bills, dismissedNotifications]);

  // Dismiss notification - add to dismissed set so it doesn't reappear
  const dismissNotification = () => {
    if (activeNotification) {
      const billId = activeNotification.Id ?? activeNotification.id;
      if (billId) {
        setDismissedNotifications(prev => new Set([...prev, billId]));
      }
    }
    setActiveNotification(null);
  };

  useEffect(() => {
    fetch("/api/bills")
      .then((res) => res.json())
      .then((data) => {
        // Filter to only show pending bills (not paid)
        const pendingBills = data.filter((bill: Bill) => bill.Status !== "paid");
        setBills(pendingBills);
      })
      .catch((err) => console.error("Error fetching bills:", err));
  }, [refreshKey]);

  const { totalAmount, count, nextUpcomingBill, overdueBills, totalOverdue, upcomingBills } = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const monthNames = ["January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"];
    const monthName = monthNames[currentMonth];

    if (!bills.length) {
      return {
        totalAmount: 0,
        count: 0,
        nextBillLabel: "No upcoming bills yet",
        monthName: monthName,
        urgentBills: [],
        overdueBills: [],
        totalOverdue: 0,
        upcomingBills: []
      };
    }

    // Get overdue bills
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const overdue = bills.filter(bill => {
      const billDate = new Date(bill.DueDate);
      billDate.setHours(0, 0, 0, 0);
      const daysUntil = Math.ceil((billDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntil < 0;
    });

    const overdueTotal = overdue.reduce((sum, bill) => sum + bill.Amount, 0);

    // Get urgent bills (due today, overdue, or within 3 days)
    const urgent = bills.filter(bill => {
      const billDate = new Date(bill.DueDate);
      billDate.setHours(0, 0, 0, 0);
      const daysUntil = Math.ceil((billDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntil <= 3;
    }).sort((a, b) => new Date(a.DueDate).getTime() - new Date(b.DueDate).getTime());

    // Filter bills for current month only
    const thisMonthBills = bills.filter(bill => {
      const billDate = new Date(bill.DueDate);
      return billDate.getMonth() === currentMonth && billDate.getFullYear() === currentYear;
    });

    const total = thisMonthBills.reduce((sum, bill) => sum + bill.Amount, 0);

    // Show all bills including overdue in upcoming list (sorted by due date)
    const sorted = [...bills].sort(
      (a, b) => new Date(a.DueDate).getTime() - new Date(b.DueDate).getTime()
    );

    let nextBillLabel = "No upcoming bills";
    let nextBillAfterToday: Bill | null = null;

    if (sorted.length > 0) {
      const next = sorted[0];
      const date = new Date(next.DueDate).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });

      let labelText = `${next.Name} on ${date}`;
      if (next.TimeToPay) {
        labelText += ` at ${next.TimeToPay}`;
      }
      nextBillLabel = labelText;
      nextBillAfterToday = next;
    }

    // Find next bill - can be overdue, due today, or future
    const sortedAllBills = [...bills].sort(
      (a, b) => new Date(a.DueDate).getTime() - new Date(b.DueDate).getTime()
    );

    if (sortedAllBills.length > 0) {
      nextBillAfterToday = sortedAllBills[0];
    }

    return {
      totalAmount: total,
      count: thisMonthBills.length,
      nextBillLabel: nextBillLabel,
      nextUpcomingBill: nextBillAfterToday,
      monthName: monthName,
      urgentBills: urgent,
      overdueBills: overdue,
      totalOverdue: overdueTotal,
      upcomingBills: sorted
    };
  }, [bills]);

  const totalFormatted = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
  }).format(totalAmount);

  const totalOverdueFormatted = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
  }).format(totalOverdue);

  return (
    <div className="dashboard-container">
      {/* Time-based notification popup */}
      {activeNotification && (
        <div className="time-notification-popup">
          <div className="time-notification-content">
            <span className="time-notification-icon">⏰</span>
            <div className="time-notification-text">
              <strong>{activeNotification.Name}</strong> is due soon!
              <br />
              <small>
                KES {activeNotification.Amount.toLocaleString()} - Due: {new Date(activeNotification.DueDate).toLocaleDateString()}
                {activeNotification.TimeToPay && ` at ${activeNotification.TimeToPay}`}
              </small>
            </div>
            <button className="time-notification-close" onClick={dismissNotification}>×</button>
          </div>
          <button
            className="time-notification-pay-btn"
            onClick={() => {
              const billId = activeNotification.Id ?? activeNotification.id;
              if (billId && onPayBill) {
                onPayBill(billId);
                dismissNotification();
              }
            }}
          >
            Pay Now
          </button>
        </div>
      )}

      <section className="dashboard-row">
        <StatCard
          label="Total Overdue"
          value={totalOverdueFormatted}
          helper={
            overdueBills.length
              ? `${overdueBills.length} ${overdueBills.length === 1 ? "bill" : "bills"} overdue`
              : "No overdue bills"
          }
        />
        <StatCard
          label="Total Upcoming"
          value={totalFormatted}
          helper={
            count
              ? `${count} ${count === 1 ? "bill" : "bills"} this month`
              : "Add a bill to get started"
          }
        />
        <StatCard
          label="Next Up"
          value={nextUpcomingBill ? nextUpcomingBill.Name : "—"}
          helper={nextUpcomingBill ? `KES ${nextUpcomingBill.Amount.toLocaleString()} due ${new Date(nextUpcomingBill.DueDate).toLocaleDateString()}` : "No upcoming bills"}
        />
      </section>

      {/* Upcoming Bills Section */}
      {upcomingBills.length > 0 && (
        <section className="upcoming-bills-section">
          <h3>📋 Upcoming Bills</h3>
          <div className="upcoming-bills-list">
            {upcomingBills.slice(0, 5).map(bill => (
              <div key={bill.Id ?? bill.id} className="upcoming-bill-item">
                <div className="upcoming-bill-info">
                  <span className="upcoming-bill-name">{bill.Name}</span>
                  <span className="upcoming-bill-date">
                    {new Date(bill.DueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    {bill.TimeToPay && ` at ${bill.TimeToPay}`}
                  </span>
                </div>
                <span className="upcoming-bill-amount">
                  KES {bill.Amount.toLocaleString()}
                </span>
              </div>
            ))}
            {upcomingBills.length > 5 && (
              <p className="upcoming-bills-more">+{upcomingBills.length - 5} more bills</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
