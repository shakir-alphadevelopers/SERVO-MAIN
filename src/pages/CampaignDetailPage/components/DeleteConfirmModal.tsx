import React from 'react';

interface Props {
    fileName: string;
    onConfirm: () => void;
    onCancel: () => void;
}

export default function DeleteConfirmModal({ fileName, onConfirm, onCancel }: Props) {
    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <h2>Delete File?</h2>

                <p>
                    Are you sure you want to delete <strong>"{fileName}"</strong>?
                </p>

                <p className="warning">
                    This action cannot be undone.
                </p>

                <div className="modal-actions">
                    <button className="btn-secondary" onClick={onCancel}>
                        Cancel
                    </button>
                    <button className="btn-danger" onClick={onConfirm}>
                        Delete
                    </button>
                </div>
            </div>
        </div>
    );
}
