import { differenceInDays, format, addDays, startOfDay, endOfDay } from 'date-fns';

export function calculateDuration(startDate: Date, endDate: Date): number {
    return differenceInDays(endDate, startDate);
}

export function formatDateRange(startDate: Date, endDate: Date): string {
    const start = format(startDate, 'MMM d, yyyy');
    const end = format(endDate, 'MMM d, yyyy');
    return `${start} - ${end}`;
}

export function addDaysToDate(date: Date, days: number): Date {
    return addDays(date, days);
}

export function isValidDateRange(startDate: Date, endDate: Date): boolean {
    return endDate > startDate;
}

export function getDateRangePresets() {
    const today = startOfDay(new Date());
    return {
        '7days': {
            label: '7 days',
            startDate: today,
            endDate: addDays(today, 7)
        },
        '14days': {
            label: '14 days',
            startDate: today,
            endDate: addDays(today, 14)
        },
        '30days': {
            label: '30 days',
            startDate: today,
            endDate: addDays(today, 30)
        }
    };
}

export function getLocalStartOfDay(date: Date): Date {
    return startOfDay(date);
}

export function getLocalEndOfDay(date: Date): Date {
    return endOfDay(date);
}
