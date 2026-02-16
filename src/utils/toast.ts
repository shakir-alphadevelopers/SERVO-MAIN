import { toast } from 'sonner';

// ============================================
// TOAST UTILITY FUNCTIONS
// ============================================

export const showToast = {
    // Basic toasts
    success: (message: string, description?: string) =>
        toast.success(message, { description }),

    error: (message: string, description?: string) =>
        toast.error(message, { description }),

    info: (message: string, description?: string) =>
        toast.info(message, { description }),

    warning: (message: string, description?: string) =>
        toast.warning(message, { description }),

    // Loading toast with ID for updates
    loading: (message: string) =>
        toast.loading(message),

    // Promise-based toast (auto handles loading/success/error)
    promise: <T>(
        promise: Promise<T>,
        messages: {
            loading: string;
            success: string | ((data: T) => string);
            error: string | ((error: Error) => string);
        }
    ) => toast.promise(promise, messages),

    // Dismiss specific or all toasts
    dismiss: (toastId?: string | number) => toast.dismiss(toastId),

    // Custom toast with action button
    action: (
        message: string,
        actionLabel: string,
        onAction: () => void
    ) => toast(message, {
        action: {
            label: actionLabel,
            onClick: onAction,
        },
    }),
};

// ============================================
// PRE-DEFINED MESSAGES (i18n ready)
// ============================================

export const toastMessages = {
    // Save operations
    save: {
        loading: 'Saving...',
        success: 'Saved successfully!',
        error: 'Failed to save. Please try again.',
    },

    // Download operations
    download: {
        loading: 'Preparing download...',
        success: 'Download complete!',
        error: 'Download failed. Please try again.',
    },

    // Delete operations
    delete: {
        loading: 'Deleting...',
        success: 'Deleted successfully',
        error: 'Failed to delete. Please try again.',
    },

    // Copy operations
    copy: {
        success: 'Copied to clipboard!',
        error: 'Failed to copy',
    },

    // Generation operations
    generate: {
        loading: 'Generating...',
        success: 'Generation complete!',
        error: 'Generation failed. Please try again.',
    },

    // Network
    network: {
        error: 'Network error. Please check your connection.',
    },

    // Auth
    auth: {
        required: 'Please log in to continue.',
    },
};
