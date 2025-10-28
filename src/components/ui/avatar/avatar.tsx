import { type PropsOf, Slot, component$ } from "@qwik.dev/core";

const Root = component$<PropsOf<"span">>(({ ...props }) => {
    return (
        <span
            {...props}
            class={["relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full", props.class].filter(Boolean).join(" ")}
        >
            <Slot />
        </span>
    );
});

const Image = component$<PropsOf<"img">>(({ ...props }) => (
    <img {...props} class={["aspect-square h-full w-full", props.class].filter(Boolean).join(" ")} />
));

const Fallback = component$<PropsOf<"span">>(({ ...props }) => {
    return (
        <span
            {...props}
            class={["bg-gray-200 absolute -z-10 flex h-full w-full items-center justify-center rounded-full", props.class].filter(Boolean).join(" ")}
        >
            <Slot />
        </span>
    );
});

export const Avatar = {
    Root,
    Image,
    Fallback,
};
