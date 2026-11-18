import React from 'react';

export default function SkillBadge({ skill, status = 'default', onRemove = null }) {
  let className = 'skill-tag';
  if (status === 'matched') className += ' matched';
  if (status === 'missing') className += ' missing';

  return (
    <span className={className}>
      {skill}
      {onRemove && (
        <button
          type="button"
          className="skill-tag-remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(skill);
          }}
          title={`Remove ${skill}`}
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
        >
          &times;
        </button>
      )}
    </span>
  );
}
