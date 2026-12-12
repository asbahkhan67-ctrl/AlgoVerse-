import { HeroSection } from "@/components/landing/HeroSection";
import { SimulatorBentoSection } from "@/components/landing/SimulatorBentoSection";
import { HowItWorksPipelineSection } from "@/components/landing/HowItWorksPipelineSection";
import { TimeComplexityHourglassSection } from "@/components/landing/TimeComplexityHourglassSection";
import { LightBeamFooter } from "@/components/layout/LightBeamFooter";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent">
      <HeroSection />
      <SimulatorBentoSection />
      <HowItWorksPipelineSection />
      <TimeComplexityHourglassSection />
      <LightBeamFooter />
    </div>
  );
}
