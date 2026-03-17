// In-memory storage interface (replaces MongoDB)
export interface IBill {
  _id: string;
  name: string;
  amountKES: number;
  dueDate: Date;
  timeToPay?: string | null;
  recurring: boolean;
  recurringFrequency?: string | null; // weekly, biweekly, monthly, yearly
  notificationMinutes?: number | null;
  category?: string | null;
  status: "pending" | "paid" | "overdue";
  paidAt?: Date | null;
  paidVia?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// In-memory storage
let bills: IBill[] = [];
let nextId = 1;

// Generate a simple ID
function generateId(): string {
  return String(nextId++);
}

export const Bill = {
  // Get all bills
  find: async () => {
    return bills.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  },

  // Create a new bill
  create: async (data: Partial<IBill>): Promise<IBill> => {
    const now = new Date();
    const newBill: IBill = {
      _id: generateId(),
      name: data.name || "",
      amountKES: data.amountKES || 0,
      dueDate: data.dueDate || new Date(),
      timeToPay: data.timeToPay || null,
      recurring: data.recurring || false,
      recurringFrequency: data.recurringFrequency || null,
      notificationMinutes: data.notificationMinutes || 60,
      category: data.category || "Other",
      status: "pending",
      paidAt: null,
      paidVia: null,
      createdAt: now,
      updatedAt: now,
    };
    bills.push(newBill);
    return newBill;
  },

  // Find and update a bill
  findByIdAndUpdate: async (id: string, update: Partial<IBill>, _options?: any): Promise<IBill | null> => {
    const index = bills.findIndex(b => b._id === id);
    if (index === -1) return null;

    bills[index] = {
      ...bills[index],
      ...update,
      updatedAt: new Date(),
    };
    return bills[index];
  },

  // Find and delete a bill
  findByIdAndDelete: async (id: string): Promise<IBill | null> => {
    const index = bills.findIndex(b => b._id === id);
    if (index === -1) return null;

    const deleted = bills[index];
    bills.splice(index, 1);
    return deleted;
  },

  // Find a bill by ID
  findById: async (id: string): Promise<IBill | null> => {
    return bills.find(b => b._id === id) || null;
  },
};

export default Bill;
