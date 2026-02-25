import React from 'react';
import { Outlet } from 'react-router-dom';

const DocumentStudioLayout: React.FC = () => {
    return (
        <div className="flex h-full w-full bg-background overflow-hidden relative">
            {/* Main Content Area */}
            <main className="flex-1 overflow-hidden h-full relative bg-background isolate">
                {/* Background Pattern */}
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

                <Outlet />
            </main>
        </div>
    );
};

export default DocumentStudioLayout;
