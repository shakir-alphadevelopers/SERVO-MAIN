import React, { useState } from 'react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { useUserProfile } from '@/hooks/useUserProfile';

import { createABTest } from '@/services/ab-tests/createABTest';
import { CreateABTestInput } from '@/types';
import { validateStep, ValidationErrors } from '@/utils/validation';
import { X, ChevronLeft, ChevronRight, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';

import Step1_Details from './Step1_Details';
import Step2_Variants from './Step2_Variants';
import Step3_Metric from './Step3_Metric';
import Step4_Duration from './Step4_Duration';
import Step5_Review from './Step5_Review';

import './ABTestCreator.scss';

interface Props {
    onClose: () => void;
}

const TOTAL_STEPS = 5;

export default function ABTestCreator({ onClose }: Props) {
    const { workspaceId } = useWorkspace();
    const { profile } = useUserProfile();

    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState<Partial<CreateABTestInput>>({});
    const [errors, setErrors] = useState<ValidationErrors>({});

    const updateFormData = (updates: Partial<CreateABTestInput>) => {
        setFormData(prev => ({ ...prev, ...updates }));
        // Clear errors for fields being updated
        if (Object.keys(errors).length > 0) {
            const newErrors = { ...errors };
            Object.keys(updates).forEach(key => delete newErrors[key as keyof ValidationErrors]);
            setErrors(newErrors);
        }
    };

    const handleNext = () => {
        // Validate current step
        const isValid = validateStep(step, formData);

        if (isValid) {
            if (step < TOTAL_STEPS) {
                setStep(prev => prev + 1);
            } else {
                handleSubmit();
            }
        } else {
            // Trigger specific errors to show up
            // validateStep returns boolean, we might need validateABTest partial?
            // Actually validateStep is a helper using boolean logic.
            // We should re-run validation to get error messages if needed.
            // For simplicity, let's just create generic errors if field missing.
            // Better: Upgrade validation util to return errors for a specific step.
            // For now, manual check or improved validation call:
            const stepErrors: ValidationErrors = {};
            if (step === 1) {
                if (!formData.name) stepErrors.name = "Name is required";
            } else if (step === 2) {
                if (!formData.variantAId) stepErrors.variantA = "Variant A is required";
                if (!formData.variantBId) stepErrors.variantB = "Variant B is required";
                if (formData.variantAId === formData.variantBId) stepErrors.variants = "Variants must be different";
            } else if (step === 3) {
                if (!formData.metric) stepErrors.metric = "Please select a metric";
            } else if (step === 4) {
                if (!formData.startDate) stepErrors.startDate = "Start date required";
                if (!formData.endDate) stepErrors.endDate = "End date required";
            }
            setErrors(stepErrors);
            toast.error("Please fix errors before proceeding");
        }
    };

    const handleBack = () => {
        if (step > 1) setStep(prev => prev - 1);
    };

    const handleSubmit = async () => {
        if (!workspaceId || !profile?.uid) return;

        setIsSubmitting(true);
        try {
            await createABTest(workspaceId, profile.uid, formData as CreateABTestInput);
            toast.success("A/B Test created successfully!");
            onClose(); // Close modal, list will auto-update via hook
        } catch (err) {
            console.error(err);
            toast.error("Failed to create test. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="ab-test-creator">
            <div className="wizard-container">
                {/* Header */}
                <div className="wizard-header">
                    <h2>Create A/B Test</h2>
                    <button className="close-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                {/* Progress */}
                <div className="wizard-progress">
                    {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
                        const stepNum = idx + 1;
                        const isActive = step === stepNum;
                        const isCompleted = step > stepNum;

                        return (
                            <div key={idx} className={`step-indicator ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}>
                                <div className="circle">
                                    {isCompleted ? <Check size={14} /> : stepNum}
                                </div>
                                <span className="hidden sm:inline">
                                    {stepNum === 1 && "Details"}
                                    {stepNum === 2 && "Variants"}
                                    {stepNum === 3 && "Metric"}
                                    {stepNum === 4 && "Duration"}
                                    {stepNum === 5 && "Review"}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* Content */}
                <div className="wizard-content">
                    {step === 1 && <Step1_Details data={formData} onChange={updateFormData} errors={errors} />}
                    {step === 2 && <Step2_Variants data={formData} onChange={updateFormData} errors={errors} />}
                    {step === 3 && <Step3_Metric data={formData} onChange={updateFormData} errors={errors} />}
                    {step === 4 && <Step4_Duration data={formData} onChange={updateFormData} errors={errors} />}
                    {step === 5 && <Step5_Review data={formData} />}
                </div>

                {/* Footer */}
                <div className="wizard-footer">
                    <button
                        className="btn-secondary"
                        onClick={step === 1 ? onClose : handleBack}
                        disabled={isSubmitting}
                    >
                        {step === 1 ? "Cancel" : "Back"}
                    </button>

                    <button
                        className="btn-primary flex items-center gap-2"
                        onClick={handleNext}
                        disabled={isSubmitting}
                    >
                        {isSubmitting && <Loader2 className="animate-spin" size={16} />}
                        {step === TOTAL_STEPS ? (isSubmitting ? "Creating..." : "Launch Test") : "Next Step"}
                        {step < TOTAL_STEPS && !isSubmitting && <ChevronRight size={16} />}
                    </button>
                </div>
            </div>
        </div>
    );
}
