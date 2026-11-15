import "react";

declare module "react" {
  interface HTMLAttributes<T> {
    [key: string]: any;
  }
  interface AnchorHTMLAttributes<T> {
    [key: string]: any;
  }
  namespace JSX {
    interface IntrinsicElements {
      "dotlottie-player": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          background?: string;
          speed?: string | number;
          loop?: boolean;
          autoPlay?: boolean;
          autoplay?: boolean;
        },
        HTMLElement
      >;
    }
  }
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "dotlottie-player": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          background?: string;
          speed?: string | number;
          loop?: boolean;
          autoPlay?: boolean;
          autoplay?: boolean;
        },
        HTMLElement
      >;
    }
  }
}
