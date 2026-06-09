import React from 'react';

export const EmptyState: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <div className="text-[40px] mb-4 text-textDark">◇</div>
      <h2 className="text-[14px] font-bold text-amber tracking-[0.2em] mb-2">NO LEADS FOUND</h2>
      <p className="text-textDim max-w-md text-[10px] tracking-[0.1em] leading-relaxed">
        THE DASHBOARD IS CURRENTLY EMPTY. LEADS WILL APPEAR HERE WHEN SUBMITTED THROUGH THE CONTACT FORM.
      </p>
    </div>
  );
};
