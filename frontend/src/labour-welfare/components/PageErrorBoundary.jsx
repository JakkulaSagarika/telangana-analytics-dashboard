import { Component } from "react";

class PageErrorBoundary extends Component {
  state = { error: null, resetKey: 0 };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Dashboard page rendering error:", error, info);
  }

  retry = () => this.setState((state) => ({ error: null, resetKey: state.resetKey + 1 }));

  render() {
    if (this.state.error) {
      return (
        <section className="page-render-error" role="alert" aria-labelledby="page-error-title">
          <h2 id="page-error-title">This page could not be displayed</h2>
          <p>Other dashboard pages remain available. Try loading this page again.</p>
          <button type="button" onClick={this.retry}>Reload page content</button>
        </section>
      );
    }
    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}

export default PageErrorBoundary;
