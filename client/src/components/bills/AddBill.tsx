import { useState } from "react";

interface AddBillProps {
  onBillAdded?: () => void;
}

// Default categories
const DEFAULT_CATEGORIES = [
  "Rent",
  "Utilities",
  "Internet",
  "Phone",
  "Insurance",
  "Subscription",
  "Loan",
  "Other"
];

export default function AddBill({ onBillAdded }: AddBillProps) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [timeToPay, setTimeToPay] = useState("");
  const [recurring, setRecurring] = useState(""); // "weekly", "biweekly", "monthly", "yearly", or ""
  const [notificationTime, setNotificationTime] = useState("60");
  const [category, setCategory] = useState("Other");
  const [customCategory, setCustomCategory] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalCategory = category === "Custom" ? customCategory : category;

    const newBill = {
      Name: name,
      Amount: Number(amount),
      DueDate: dueDate,
      TimeToPay: timeToPay,
      Recurring: !!recurring, // Convert to boolean for storage
      RecurringFrequency: recurring, // Store the frequency
      NotificationMinutes: Number(notificationTime),
      Category: finalCategory,
    };

    try {
      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newBill),
      });

      if (res.ok) {
        await res.json();

        setName("");
        setAmount("");
        setDueDate("");
        setTimeToPay("");
        setRecurring("");
        setNotificationTime("60");
        setCategory("Other");
        setCustomCategory("");

        setMessage("✅ Bill added successfully");
        setTimeout(() => setMessage(""), 4000);

        if (onBillAdded) {
          onBillAdded();
        }
      } else {
        const errorData = await res.json();
        setMessage(`❌ ${errorData.error || "Failed to save bill"}`);
      }
    } catch (err) {
      console.error("Error:", err);
      setMessage("❌ Error saving bill");
    }
  };

  const isSuccess = message.startsWith("✅");

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <label htmlFor="bill-name">Bill name</label>
          <input
            id="bill-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rent, Internet, Electricity"
            required
          />
        </div>

        <div className="form-row-inline">
          <div className="form-row">
            <label htmlFor="bill-amount">Amount (Ksh)</label>
            <input
              id="bill-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="form-row">
            <label htmlFor="bill-due-date">Due date</label>
            <input
              id="bill-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </div>

          <div className="form-row">
            <label htmlFor="bill-time-to-pay">Time to pay</label>
            <input
              id="bill-time-to-pay"
              type="time"
              value={timeToPay}
              onChange={(e) => setTimeToPay(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <label htmlFor="bill-category">Category</label>
          <select
            id="bill-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="category-select"
          >
            {DEFAULT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
            <option value="Custom">+ Custom Category</option>
          </select>
        </div>

        {category === "Custom" && (
          <div className="form-row">
            <label htmlFor="custom-category">Custom Category Name</label>
            <input
              id="custom-category"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Enter category name"
              required
            />
          </div>
        )}

        <div className="form-row">
          <label htmlFor="notification-time">Remind me</label>
          <select
            id="notification-time"
            value={notificationTime}
            onChange={(e) => setNotificationTime(e.target.value)}
            className="notification-select"
          >
            <option value="1">1 minute before</option>
            <option value="15">15 minutes before</option>
            <option value="30">30 minutes before</option>
            <option value="60">1 hour before</option>
            <option value="120">2 hours before</option>
          </select>
        </div>

        <div className="form-row">
          <button type="submit">Add bill</button>
          <p className="helper-text">
            Tip: Add all your monthly bills so you can see them at a glance.
          </p>
        </div>

        <div className="form-row">
          <label htmlFor="bill-recurring">Recurring:</label>
          <select
            id="bill-recurring"
            value={recurring}
            onChange={(e) => setRecurring(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '14px',
              backgroundColor: 'white',
              minWidth: '180px'
            }}
          >
            <option value="">One-time</option>
            <option value="weekly">Weekly</option>
            <option value="biweekly">Bi-weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
      </form>

      {message && (
        <p
          className={`status-message ${isSuccess ? "status-success" : "status-error"
            }`}
        >
          {message}
        </p>
      )}
    </>
  );
}
