import "csstype";
import "react";

declare module "csstype" {
  interface Properties {
    cornerShape?: string;
  }
}

declare module "react" {
  interface CSSProperties {
    cornerShape?: string;
  }
}
