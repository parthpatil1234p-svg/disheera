import React from 'react';
import { Link } from 'react-router-dom';
import AnimatedButton from '@/components/ui/AnimatedButton';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-xl mx-auto py-8">
      <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
        <div className="relative p-8 sm:p-10 text-center space-y-4 overflow-hidden rounded-[inherit]">
          <BorderBeam size={150} duration={15} colorFrom="#2563EB" colorTo="#10B981" />
          <div className="font-mono text-4xl font-extrabold text-[#2563EB]">404</div>
          <h1 className="font-heading text-2xl font-bold text-[#0F172A] m-0">Route Not Found</h1>
          <p className="text-sm text-[#475569] m-0">
            This path is not available on the Student &amp; Public Portal (or belongs strictly to the separate Admin Console). Press <code>Ctrl+K</code> to search any verified route.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/">
              <AnimatedButton>Return Home</AnimatedButton>
            </Link>
            <Link to="/dashboard">
              <AnimatedButton variant="outline">Open Student Dashboard</AnimatedButton>
            </Link>
          </div>
        </div>
      </GlowBorderCard>
    </div>
  );
};

export default NotFoundPage;
