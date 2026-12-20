import type { ReactNode } from "react";
export function Modal({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <>
      <button type="button" data-open-dialog>
        {label}
      </button>
      <dialog>
        <button type="button" className="float-right" data-close-dialog>
          Close
        </button>
        {children}
      </dialog>
    </>
  );
}
function widget(name: string, props: Record<string, unknown>) {
  return <div data-widget={name} data-props={JSON.stringify(props)} />;
}
export const Editor = (props: Record<string, unknown>) =>
  widget("Editor", props);
export const Photo = (props: Record<string, unknown>) => widget("Photo", props);
export const Copy = () => widget("Copy", {});
export const Bookmark = (props: { slug: string }) => widget("Bookmark", props);
