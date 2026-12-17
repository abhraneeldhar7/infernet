"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";

type CreateWorkspaceDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function CreateWorkspaceDialog({ open, onOpenChange }: CreateWorkspaceDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent />
        </Dialog>
    );
}
