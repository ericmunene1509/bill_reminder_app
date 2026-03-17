import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface User {
    id: string;
    name: string;
    email: string;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<boolean>;
    register: (name: string, email: string, password: string) => Promise<boolean>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = "http://localhost:5000/api";

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Check for stored user and validate with server
        const storedToken = localStorage.getItem("bill_reminder_token");
        const storedUser = localStorage.getItem("bill_reminder_user");

        if (storedToken && storedUser) {
            // Validate token with server
            fetch(`${API_URL}/auth/verify`, {
                headers: {
                    Authorization: `Bearer ${storedToken}`,
                },
            })
                .then((res) => {
                    if (res.ok) {
                        setUser(JSON.parse(storedUser));
                    } else {
                        // Token invalid, clear storage
                        localStorage.removeItem("bill_reminder_token");
                        localStorage.removeItem("bill_reminder_user");
                    }
                })
                .catch(() => {
                    localStorage.removeItem("bill_reminder_token");
                    localStorage.removeItem("bill_reminder_user");
                })
                .finally(() => setIsLoading(false));
        } else {
            setIsLoading(false);
        }
    }, []);

    const login = async (email: string, password: string): Promise<boolean> => {
        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, password }),
            });

            if (response.ok) {
                const data = await response.json();
                setUser(data.user);
                localStorage.setItem("bill_reminder_token", data.token);
                localStorage.setItem("bill_reminder_user", JSON.stringify(data.user));
                return true;
            }
            return false;
        } catch (error) {
            console.error("Login error:", error);
            return false;
        }
    };

    const register = async (name: string, email: string, password: string): Promise<boolean> => {
        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ name, email, password }),
            });

            if (response.ok) {
                const data = await response.json();
                setUser(data.user);
                localStorage.setItem("bill_reminder_token", data.token);
                localStorage.setItem("bill_reminder_user", JSON.stringify(data.user));
                return true;
            }
            return false;
        } catch (error) {
            console.error("Registration error:", error);
            return false;
        }
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem("bill_reminder_token");
        localStorage.removeItem("bill_reminder_user");
    };

    return (
        <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
