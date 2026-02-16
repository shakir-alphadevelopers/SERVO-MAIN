export async function prepareImageForGemini(
    file: File,
    maxSize = 1536,
    quality = 0.8
): Promise<{ base64: string; mimeType: string }> {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.src = url;

    await new Promise<void>((res) => (img.onload = () => res()));

    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);

    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob: Blob = await new Promise((res) =>
        canvas.toBlob((b) => res(b!), "image/jpeg", quality)
    );

    const base64 = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onloadend = () =>
            res(reader.result!.toString().split(",")[1]);
        reader.readAsDataURL(blob);
    });

    URL.revokeObjectURL(url);

    return {
        base64,
        mimeType: "image/jpeg",
    };
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
}

export async function extractDominantColors(file: File, count = 3): Promise<string[]> {
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.src = url;

        img.onload = () => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                resolve([]);
                return;
            }

            // Downscale for performance
            const width = 100;
            const scale = width / img.width;
            const height = Math.round(img.height * scale);

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            const imageData = ctx.getImageData(0, 0, width, height).data;
            const colorCounts: Record<string, number> = {};

            for (let i = 0; i < imageData.length; i += 4) {
                const r = imageData[i];
                const g = imageData[i + 1];
                const b = imageData[i + 2];
                const a = imageData[i + 3];

                if (a < 128) continue; // Skip transparent

                // Quantize to reduce noise (round to nearest 32)
                const qR = Math.round(r / 32) * 32;
                const qG = Math.round(g / 32) * 32;
                const qB = Math.round(b / 32) * 32;

                const hex = `#${((1 << 24) + (qR << 16) + (qG << 8) + qB).toString(16).slice(1)}`;
                colorCounts[hex] = (colorCounts[hex] || 0) + 1;
            }

            const sortedColors = Object.entries(colorCounts)
                .sort(([, a], [, b]) => b - a)
                .slice(0, count)
                .map(([color]) => color);

            URL.revokeObjectURL(url);
            resolve(sortedColors);
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve([]);
        };
    });
}
