import React, { useState } from 'react';
import { CampaignFile } from '@/types/campaign';

interface Props {
    image: CampaignFile;
    selected?: boolean;
    onSelect?: (selected: boolean) => void;
    onView: () => void;
    onDelete: () => void;
}

export default function ImageCard({ image, selected, onSelect, onView, onDelete }: Props) {
    const [hover, setHover] = useState(false);

    return (
        <div
            className={`image-card ${selected ? 'selected' : ''}`}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onClick={() => onSelect?.(!selected)} // Allow clicking card to select?? Or just view? Let's make card click select if we are in select mode, OR keep view? view is better. Checkbox should be separate.
        >
            <div className={`selection-checkbox ${selected || hover ? 'visible' : ''}`} onClick={(e) => e.stopPropagation()}>
                <input
                    type="checkbox"
                    checked={selected || false}
                    onChange={(e) => onSelect?.(e.target.checked)}
                />
            </div>

            <img
                src={image.url}
                alt={image.name}
                onClick={onView}
                className={selected ? 'selected-img' : ''}
            />

            {hover && (
                <div className="overlay">
                    <button
                        className="view-btn"
                        onClick={(e) => { e.stopPropagation(); onView(); }}
                        aria-label="View full size"
                    >
                        👁
                    </button>
                    <button
                        className="delete-btn"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete();
                        }}
                        aria-label="Delete image"
                    >
                        🗑
                    </button>
                </div>
            )}
        </div>
    );
}
