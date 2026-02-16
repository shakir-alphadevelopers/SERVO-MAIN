import { CreateABTestInput } from '@/types';
import { calculateDuration } from './dateHelpers';
import { TEST_DURATION_LIMITS } from '@/constants/ab-tests';

export interface ValidationErrors {
    name?: string;
    description?: string;
    variantA?: string;
    variantB?: string;
    variants?: string;
    metric?: string;
    startDate?: string;
    endDate?: string;
    dateRange?: string;
    duration?: string;
}

export function validateABTest(input: Partial<CreateABTestInput>): ValidationErrors | null {
    const errors: ValidationErrors = {};

    // Name validation
    if (!input.name?.trim()) {
        errors.name = 'Test name is required';
    } else if (input.name.length > 100) {
        errors.name = 'Name must be under 100 characters';
    }

    // Description validation
    if (input.description && input.description.length > 500) {
        errors.description = 'Description must be under 500 characters';
    }

    // Variant validation
    if (!input.variantAId) {
        errors.variantA = 'Please select Variant A';
    }

    if (!input.variantBId) {
        errors.variantB = 'Please select Variant B';
    }

    if (input.variantAId && input.variantBId && input.variantAId === input.variantBId) {
        errors.variants = 'Variants must be different creatives';
    }

    // Metric validation
    if (!input.metric) {
        errors.metric = 'Please select a success metric';
    }

    // Date validation
    if (!input.startDate) {
        errors.startDate = 'Start date is required';
    }

    if (!input.endDate) {
        errors.endDate = 'End date is required';
    }

    if (input.startDate && input.endDate) {
        if (input.endDate <= input.startDate) {
            errors.dateRange = 'End date must be after start date';
        }

        const duration = calculateDuration(input.startDate, input.endDate);

        if (duration < TEST_DURATION_LIMITS.MIN_DAYS) {
            errors.duration = `Test must run for at least ${TEST_DURATION_LIMITS.MIN_DAYS} days`;
        }

        // Warning mainly, but can be error if strict
        // We treat > 90 as valid but maybe UI shows warning. 
        // Here we return null for valid. 
    }

    return Object.keys(errors).length > 0 ? errors : null;
}

export function validateStep(step: number, formData: Partial<CreateABTestInput>): boolean {
    switch (step) {
        case 1:
            return !!formData.name?.trim();
        case 2:
            return !!formData.variantAId && !!formData.variantBId &&
                formData.variantAId !== formData.variantBId;
        case 3:
            return !!formData.metric;
        case 4:
            if (!formData.startDate || !formData.endDate) return false;
            if (formData.endDate <= formData.startDate) return false;
            const duration = calculateDuration(formData.startDate, formData.endDate);
            return duration >= TEST_DURATION_LIMITS.MIN_DAYS;
        default:
            return true;
    }
}
