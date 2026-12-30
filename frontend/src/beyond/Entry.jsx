import { Component, lazy, Suspense, useRef } from "react";
import { useInView } from "framer-motion";

const Beyond = lazy(() => import("./Beyond"));
class Boundary extends Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <p>
        Additional evidence tools are unavailable. Your report is unaffected.
      </p>
    ) : (
      this.props.children
    );
  }
}

export default function Entry(props) {
  const ref = useRef(null);
  const near = useInView(ref, { once: true, margin: "800px 0px" });
  return (
    <div ref={ref} style={{ minHeight: "min(44vw, 490px)" }}>
      {near && (
        <Boundary>
          <Suspense fallback={null}>
            <Beyond {...props} />
          </Suspense>
        </Boundary>
      )}
    </div>
  );
}
