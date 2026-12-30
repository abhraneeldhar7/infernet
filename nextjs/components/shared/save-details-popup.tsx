import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SaveDetailsPopupProps = {
  visible: boolean;
  saveLoading: boolean;
  onCancel: () => void;
  onSave: () => void;
};

export default function SaveDetailsPopup({
  visible,
  saveLoading,
  onCancel,
  onSave,
}: SaveDetailsPopupProps) {
  return (
    <div
      className={cn(
        " fixed left-[50%] translate-x-[-50%] max-w-[500px] w-full transition-all p-5",
        visible ? "bottom-0" : "-bottom-30",
      )}
    >
      <div className="flex gap-2 items-center justify-between border shadow-sm bg-muted/40 backdrop-blur-[10px] p-2 pl-4 rounded-md">
        <p className="text-sm font-medium text-muted-foreground">
          Save your made changes
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={saveLoading}
          >
            Cancel
          </Button>
          <Button
            className="w-17"
            type="button"
            loading={saveLoading}
            onClick={onSave}
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
