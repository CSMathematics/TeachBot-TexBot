import React from 'react';
import { Outlet } from 'react-router-dom';

const DocumentStudioLayout: React.FC = () => {
    return (
        <div className="flex h-full w-full bg-background overflow-hidden relative">
            <div className="flex-1 overflow-hidden h-full relative bg-background">
                <Outlet />
            </div>
        </div>
    );
};

export default DocumentStudioLayout;
