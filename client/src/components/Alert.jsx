import React from 'react';

export default function Alert({ type = 'info', children, title }) {
  const alertClass = `alert alert-${type}`;

  return (
    <div className={alertClass} role="alert">
      <div style={{ flex: 1 }}>
        {title && <div style={{ fontWeight: 600, marginBottom: '2px' }}>{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}
