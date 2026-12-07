import React from 'react';
import { Outlet } from 'react-router-dom';
import { BrainCircuit } from 'lucide-react';

const AuthLayout: React.FC = () => {
    return (
        <div className="flex min-h-screen bg-background text-foreground overflow-hidden selection:bg-primary/20 selection:text-primary">
            {/* Left Pane - Art/Branding (Hidden on mobile) */}
            <div className="hidden lg:flex w-1/2 flex-col justify-between relative p-12 overflow-hidden bg-black/95">
                {/* Floating gradient grid lines */}

                <div className="relative z-10 flex items-center space-x-3">
                    <div className="bg-primary/10 p-2.5 rounded-xl border border-primary/20">
                        <BrainCircuit className="w-4 h-4 text-primary" aria-hidden="true" />
                    </div>
                    <span className="text-2xl font-medium tracking-tight text-white">EduTeX</span>
                </div>

                <div className="relative z-10 max-w-lg">
                    <h1 className="text-5xl font-medium text-white mb-6 leading-tight tracking-tight">
                        Ύλη, ασκήσεις και διαγωνίσματα σε LaTeX.
                    </h1>
                    <p className="text-lg text-slate-400 mb-8 leading-relaxed max-w-md">
                        Το EduTeX μετατρέπει θέματα και ασκήσεις σε έτοιμα προς εκτύπωση έγγραφα για το ελληνικό λύκειο.
                    </p>

                    <div className="flex items-center space-x-4">
                        <div className="flex -space-x-3">
                            {['Μ', 'Κ', 'Ε', 'Α'].map((letter, idx) => (
                                <div
                                    key={letter}
                                    style={{ zIndex: 10 - idx }}
                                    className="relative w-10 h-10 rounded-full border-2 border-black flex items-center justify-center bg-slate-800 text-xs font-medium text-slate-400"
                                >
                                    {letter}
                                </div>
                            ))}
                        </div>
                        <p className="text-sm font-medium text-slate-300">
                            Για εκπαιδευτικούς δευτεροβάθμιας εκπαίδευσης
                        </p>
                    </div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-sm text-slate-500 font-medium">
                    <p>© {new Date().getFullYear()} EduTeX</p>
                </div>
            </div>

            {/* Right Pane - Auth Forms */}
            <div className="flex-1 flex flex-col justify-center items-center p-8 bg-background relative z-10">
                <div className="w-full max-w-md">
                    <Outlet />
                </div>
            </div>
        </div>
    );
};

export default AuthLayout;
