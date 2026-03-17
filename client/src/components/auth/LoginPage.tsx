import { useState } from "react";
import { useAuth } from "./AuthContext";
import VerifyEmail from "./VerifyEmail";

interface LoginPageProps {
    onLoginSuccess: () => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
    const [isLogin, setIsLogin] = useState(true);
    const [showVerification, setShowVerification] = useState(false);
    const [pendingEmail, setPendingEmail] = useState("");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const { login, register } = useAuth();

    const validateEmail = (email: string): boolean => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    const validatePassword = (password: string): string | null => {
        if (password.length < 8) {
            return "Password must be at least 8 characters long";
        }
        if (!/[A-Z]/.test(password)) {
            return "Password must contain at least one uppercase letter";
        }
        if (!/[a-z]/.test(password)) {
            return "Password must contain at least one lowercase letter";
        }
        if (!/[0-9]/.test(password)) {
            return "Password must contain at least one number";
        }
        return null;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        // Validate email
        if (!validateEmail(email)) {
            setError("Please enter a valid email address");
            return;
        }

        // Validate password for login
        if (isLogin) {
            if (!password) {
                setError("Please enter your password");
                return;
            }
        } else {
            // Validate password for registration
            const passwordError = validatePassword(password);
            if (passwordError) {
                setError(passwordError);
                return;
            }

            // Check password match
            if (password !== confirmPassword) {
                setError("Passwords do not match");
                return;
            }

            // Validate name
            if (!name.trim()) {
                setError("Please enter your full name");
                return;
            }
        }

        setLoading(true);

        try {
            let success: boolean;
            if (isLogin) {
                success = await login(email, password);
            } else {
                success = await register(name, email, password);
            }

            if (success) {
                if (!isLogin) {
                    // Show verification for new registrations
                    setPendingEmail(email);
                    setShowVerification(true);
                    return;
                }
                // Handle remember me
                if (rememberMe) {
                    localStorage.setItem("bill_reminder_remember", "true");
                }
                onLoginSuccess();
            } else {
                setError(isLogin ? "Invalid email or password" : "Registration failed. Please try again.");
            }
        } catch {
            setError("An error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleVerificationSuccess = () => {
        if (rememberMe) {
            localStorage.setItem("bill_reminder_remember", "true");
        }
        onLoginSuccess();
    };

    if (showVerification) {
        return (
            <VerifyEmail
                email={pendingEmail}
                onVerified={handleVerificationSuccess}
                onBack={() => setShowVerification(false)}
            />
        );
    }

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo">💰</div>
                    <h1>Bill Reminder</h1>
                    <p>{isLogin ? "Welcome back! Sign in to continue." : "Create an account to get started."}</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    {!isLogin && (
                        <div className="form-group">
                            <label>Full Name</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="John Doe"
                                disabled={loading}
                                autoComplete="name"
                            />
                        </div>
                    )}

                    <div className="form-group">
                        <label>Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            disabled={loading}
                            autoComplete="email"
                        />
                    </div>

                    <div className="form-group password-group">
                        <label>Password</label>
                        <div className="password-input-wrapper">
                            <input
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={isLogin ? "••••••••" : "Create a strong password"}
                                disabled={loading}
                                autoComplete={isLogin ? "current-password" : "new-password"}
                            />
                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                tabIndex={-1}
                            >
                                {showPassword ? "👁️" : "👁️‍🗨️"}
                            </button>
                        </div>
                        {!isLogin && (
                            <span className="password-hint">
                                At least 8 characters, uppercase, lowercase, and number
                            </span>
                        )}
                    </div>

                    {!isLogin && (
                        <div className="form-group password-group">
                            <label>Confirm Password</label>
                            <div className="password-input-wrapper">
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Confirm your password"
                                    disabled={loading}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    tabIndex={-1}
                                >
                                    {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                                </button>
                            </div>
                        </div>
                    )}

                    {isLogin && (
                        <div className="auth-options">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                />
                                <span className="checkbox-custom"></span>
                                Remember me
                            </label>
                            <button type="button" className="forgot-password">
                                Forgot password?
                            </button>
                        </div>
                    )}

                    {error && <div className="auth-error">{error}</div>}

                    <button type="submit" className="auth-submit-btn" disabled={loading}>
                        {loading ? "Please wait..." : isLogin ? "Sign In" : "Create Account"}
                    </button>
                </form>

                <div className="auth-switch">
                    {isLogin ? (
                        <>
                            Don't have an account?{" "}
                            <button type="button" onClick={() => { setIsLogin(false); setError(""); }}>
                                Sign Up
                            </button>
                        </>
                    ) : (
                        <>
                            Already have an account?{" "}
                            <button type="button" onClick={() => { setIsLogin(true); setError(""); }}>
                                Sign In
                            </button>
                        </>
                    )}
                </div>

                <div className="auth-demo-note">
                    <p>🔒 Your data is stored securely in your browser</p>
                </div>
            </div>
        </div>
    );
}
