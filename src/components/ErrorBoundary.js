import React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
    container: {
        padding: '20px',
        color: tokens.colorPaletteRedForeground1,
        backgroundColor: tokens.colorPaletteRedBackground1,
        border: `1px solid ${tokens.colorPaletteRedBorder1}`,
        borderRadius: tokens.borderRadiusMedium,
        margin: '20px',
        fontFamily: 'Segoe UI, sans-serif'
    },
    title: {
        fontWeight: 'bold',
        fontSize: '16px',
        marginBottom: '10px'
    },
    pre: {
        whiteSpace: 'pre-wrap',
        fontSize: '12px',
        fontFamily: 'Consolas, monospace'
    }
});

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("Uncaught error:", error, errorInfo);
        this.setState({ errorInfo });
    }

    render() {
        if (this.state.hasError) {
            return <ErrorDisplay error={this.state.error} componentStack={this.state.errorInfo?.componentStack} />;
        }

        return this.props.children;
    }
}

// Separate component to use hooks for styling
const ErrorDisplay = ({ error, componentStack }) => {
    const styles = useStyles();
    return (
        <div className={styles.container}>
            <div className={styles.title}>Something went wrong</div>
            <div>{error?.toString()}</div>
            {componentStack && <pre className={styles.pre}>{componentStack}</pre>}
            <button
                onClick={() => window.location.reload()}
                style={{ marginTop: '15px', padding: '8px 16px', cursor: 'pointer' }}
            >
                Reload Add-in
            </button>
        </div>
    );
};

export default ErrorBoundary;
