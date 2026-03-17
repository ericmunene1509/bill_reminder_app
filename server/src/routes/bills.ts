import { Router, Request, Response } from "express";
import Bill from "../models/Bill";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    // First, update any overdue bills
    const allBills = await Bill.find();
    const now = new Date();

    for (const bill of allBills) {
      if (bill.status === "pending") {
        const dueDate = new Date(bill.dueDate);
        if (bill.timeToPay) {
          const [hours, minutes] = bill.timeToPay.split(':');
          dueDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        } else {
          dueDate.setHours(23, 59, 59, 999);
        }

        if (now > dueDate) {
          await Bill.findByIdAndUpdate(bill._id, { status: "overdue" });
        }
      }
    }

    const bills = await Bill.find();
    const transformedBills = bills.map((bill: any) => ({
      id: bill._id,
      Id: bill._id,
      Name: bill.name,
      Amount: bill.amountKES,
      DueDate: bill.dueDate,
      TimeToPay: bill.timeToPay,
      Recurring: bill.recurring,
      RecurringFrequency: bill.recurringFrequency,
      Status: bill.status,
      Category: bill.category,
      NotificationMinutes: bill.notificationMinutes,
    }));
    res.json(transformedBills);
  } catch (err) {
    console.error("Error fetching bills:", err);
    res.status(500).json({ error: "Failed to fetch bills" });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { Name, Amount, DueDate, TimeToPay, Recurring, RecurringFrequency, Category, NotificationMinutes } = req.body;

    if (!Name || !Amount || !DueDate) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const bill = await Bill.create({
      name: Name,
      amountKES: Number(Amount),
      dueDate: new Date(DueDate),
      timeToPay: TimeToPay || null,
      recurring: Boolean(Recurring),
      recurringFrequency: RecurringFrequency || null,
      category: Category || "Other",
      notificationMinutes: NotificationMinutes || 60,
    });

    const transformedBill = {
      id: bill._id,
      Id: bill._id,
      Name: bill.name,
      Amount: bill.amountKES,
      DueDate: bill.dueDate,
      TimeToPay: bill.timeToPay,
      Recurring: bill.recurring,
      RecurringFrequency: bill.recurringFrequency,
      Status: bill.status,
      Category: bill.category,
      NotificationMinutes: bill.notificationMinutes,
    };

    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('bill-added', transformedBill);
    }

    res.status(201).json(transformedBill);
  } catch (err) {
    console.error("Error creating bill:", err);
    res.status(500).json({ error: "Failed to create bill" });
  }
});

router.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { DueDate, TimeToPay } = req.body;

    if (!DueDate) {
      return res.status(400).json({ error: "DueDate is required to reschedule" });
    }

    const bill = await Bill.findByIdAndUpdate(
      id,
      {
        dueDate: new Date(DueDate),
        timeToPay: TimeToPay ?? undefined,
      },
      { new: true }
    );

    if (!bill) {
      return res.status(404).json({ error: "Bill not found" });
    }

    const transformedBill = {
      id: bill._id,
      Id: bill._id,
      Name: bill.name,
      Amount: bill.amountKES,
      DueDate: bill.dueDate,
      TimeToPay: bill.timeToPay,
      Recurring: bill.recurring,
      Status: bill.status,
      Category: bill.category,
      NotificationMinutes: bill.notificationMinutes,
    };

    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('bill-updated', transformedBill);
    }

    res.json(transformedBill);
  } catch (err) {
    console.error("Error updating bill:", err);
    res.status(500).json({ error: "Failed to update bill" });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await Bill.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ error: "Bill not found" });
    }

    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('bill-deleted', { id });
    }

    res.status(204).send();
  } catch (err) {
    console.error("Error deleting bill:", err);
    res.status(500).json({ error: "Failed to delete bill" });
  }
});

// Get paid bill history
router.get("/history", async (req: Request, res: Response) => {
  try {
    const allBills = await Bill.find();
    const paidBills = allBills
      .filter((bill: any) => bill.status === "paid")
      .map((bill: any) => ({
        id: bill._id,
        Id: bill._id,
        Name: bill.name,
        Amount: bill.amountKES,
        DueDate: bill.dueDate,
        PaidAt: bill.paidAt,
        PaidVia: bill.paidVia,
        Category: bill.category,
      }))
      .sort((a: any, b: any) => new Date(b.PaidAt).getTime() - new Date(a.PaidAt).getTime());
    res.json(paidBills);
  } catch (err) {
    console.error("Error fetching history:", err);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

// Mark bill as paid
router.post("/:id/pay", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { paymentMethod } = req.body;

    const bill = await Bill.findByIdAndUpdate(
      id,
      {
        status: "paid",
        paidAt: new Date(),
        paidVia: paymentMethod || "M-Pesa",
      },
      { new: true }
    );

    if (!bill) {
      return res.status(404).json({ error: "Bill not found" });
    }

    const transformedBill = {
      id: bill._id,
      Id: bill._id,
      Name: bill.name,
      Amount: bill.amountKES,
      DueDate: bill.dueDate,
      Status: bill.status,
      PaidAt: bill.paidAt,
      PaidVia: bill.paidVia,
      Category: bill.category,
    };

    res.json(transformedBill);
  } catch (err) {
    console.error("Error marking bill as paid:", err);
    res.status(500).json({ error: "Failed to mark bill as paid" });
  }
});

export default router;
