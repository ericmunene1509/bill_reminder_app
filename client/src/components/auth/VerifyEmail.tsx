import { useState } from "react";

interface VerifyEmailProps {
    email: string;
    onVerified: () => void;
    onBack: () => void;
}

export default function VerifyEmail({ email, onVerified, onBack }: VerifyEmailProps) {
    const [verificationCode, setVerificationCode] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const [codeSent, setCodeSent] = useState(false);

    // Simulated verification - in production, this would call an API
    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        // Demo: accept any 6-digit code
        if (verificationCode.length === 6 && /^\d+$/.test(verificationCode)) {
            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 1000));
            onVerified();
        } else {
            setError("Invalid verification code. Please enter the 6-digit code sent to your email.");
        }
        setLoading(false);
    };

    const handleResendCode = async () => {
        setResendLoading(true);
        // Simulate sending new code
        await new Promise(resolve => setTimeout(resolve, 1000));
        setCodeSent(true);
        setResendLoading(false);
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo">✉️</div>
                    <h1>Verify Your Email</h1>
                    <p>We've sent a verification code to</p>
                    <p className="verify-email">{email}</p>
                </div>

                <form onSubmit={handleVerify} className="auth-form">
                    <div className="form-group">
                        <label>Verification Code</label>
                        <input
                            type="text"
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Enter 6-digit code"
                            maxLength={6}
                            required
                        />
                    </div>

                    {error && <div className="auth-error">{error}</div>}

                    <button type="submit" className="auth-submit-btn" disabled={loading || verificationCode.length !== 6}>
                        {loading ? "Verifying..." : "Verify Email"}
                    </button>
                </form>

                <div className="auth-options">
                    <button
                        type="button"
                        className="forgot-password"
                        onClick={handleResendCode}
                        disabled={resendLoading}
                    >
                        {resendLoading ? "Sending..." : codeSent ? "Code sent! Resend again?" : "Didn't receive the code? Resend"}
                    </button>
                </div>

                <div className="auth-switch">
                    <button type="button" onClick={onBack}>
                        ← Back to sign in
                    </button>
                </div>
            </div>
        </div>
    );
}
