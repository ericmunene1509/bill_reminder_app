// backend/server.js
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

let bills = [];

app.post("/api/bills", (req, res) => {
    const { Name, Amount, DueDate, TimeToPay, Recurring } = req.body;

    if (!Name || !Amount || !DueDate) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const newBill = {
        id: bills.length + 1,
        Name,
        Amount,
        DueDate,
        TimeToPay: TimeToPay || null,
        Recurring: Boolean(Recurring),
    };

    bills.push(newBill);
    res.status(201).json(newBill);
});

app.get("/api/bills", (req, res) => {
    res.json(bills);
});

app.delete("/api/bills/:id", (req, res) => {
    const id = Number(req.params.id);
    const existing = bills.find(b => b.id === id);

    if (!existing) {
        return res.status(404).json({ error: "Bill not found" });
    }

    bills = bills.filter(b => b.id !== id);
    return res.status(204).send();
});

app.put("/api/bills/:id", (req, res) => {
    const id = Number(req.params.id);
    const { DueDate, TimeToPay } = req.body;

    const billIndex = bills.findIndex(b => b.id === id);
    if (billIndex === -1) {
        return res.status(404).json({ error: "Bill not found" });
    }

    if (!DueDate) {
        return res.status(400).json({ error: "DueDate is required to reschedule" });
    }

    bills[billIndex] = {
        ...bills[billIndex],
        DueDate,
        TimeToPay: TimeToPay ?? bills[billIndex].TimeToPay,
    };

    return res.json(bills[billIndex]);
});

app.listen(5000, () => {
    console.log("✅ Backend running on http://localhost:5000");
});