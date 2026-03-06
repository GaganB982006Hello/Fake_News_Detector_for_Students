'use client';

export default function FactCheckingChecklist() {
    const steps = [
        { id: 1, label: "Check the Source", description: "Is the website reputable? Look for 'About Us' or contact info." },
        { id: 2, label: "Read Beyond the Headline", description: "Does the story match the clickbait title?" },
        { id: 3, label: "Check the Date", description: "Is this old news being recirculated as current?" },
        { id: 4, label: "Check Your Biases", description: "Does this article play to your own beliefs?" },
        { id: 5, label: "Consult the Experts", description: "Check Snopes, Politifact, or Reuters Fact Check." }
    ];

    return (
        <div className="bg-white/80 backdrop-blur-md border border-indigo-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-xl font-bold text-indigo-900 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                Fact-Checker's Toolkit
            </h3>
            <div className="space-y-4">
                {steps.map((step) => (
                    <div key={step.id} className="group flex gap-4 p-3 rounded-xl hover:bg-indigo-50 transition-colors cursor-pointer">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                            {step.id}
                        </div>
                        <div>
                            <p className="font-semibold text-gray-800">{step.label}</p>
                            <p className="text-sm text-gray-600">{step.description}</p>
                        </div>
                    </div>
                ))}
            </div>
            <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-100 text-sm text-amber-800 italic">
                "Critical thinking is the best shield against misinformation."
            </div>
        </div>
    );
}
