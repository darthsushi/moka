import { useEffect, useRef, useState } from 'react';
import { Button, Dropdown, Label } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useIsMobile } from '@/hooks/useIsMobile';
import Icon from '../../icons/Icon.ui';

export default function TableExtraActions({ actions, disabled }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const container = useRef(null);
  const buttons = useRef(null);
  const [compact, setCompact] = useState(true);

  useEffect(() => {
    if (!container.current || !buttons.current) return;
    const measure = () => setCompact(isMobile || buttons.current.scrollWidth > container.current.clientWidth);
    const frame = window.requestAnimationFrame(measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(container.current);
    observer?.observe(buttons.current);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isMobile, actions.length]);

  if (!actions.length) return null;
  return <div ref={ container } className="relative min-w-0 flex-1 overflow-hidden">
    {/* Keep the intrinsic button widths measurable without exposing duplicate controls. */}
    <div ref={ buttons } aria-hidden={ compact || undefined } inert={ compact || undefined }
      className={ `flex w-max items-center gap-1 ${compact ? 'pointer-events-none invisible absolute left-0 top-0' : 'ml-auto'}` }>
      { actions.map((action, index) => <Button key={ action.id ?? index } onPress={ action.onPress }
        isIconOnly={ action.isIconOnly } aria-label={ action.isIconOnly ? action.displayText : undefined }
        variant={ action.variant } isPending={ action.isPending } isDisabled={ disabled || action.isDisabled }>
        { action.iconName && <Icon filled={ action.iconFilled } name={ action.iconName } /> }
        { !action.isIconOnly && action.displayText }
      </Button>) }
    </div>
    { compact && <div className="flex justify-end">
      <Dropdown>
        <Button variant="tertiary" isPending={ actions.some(action => action.isPending) }
          isDisabled={ disabled || actions.every(action => action.isDisabled) }>
          { t('common:actions.moreActions') }<Icon name="more-horiz" />
        </Button>
        <Dropdown.Popover placement="bottom end">
          <Dropdown.Menu aria-label={ t('common:actions.moreActions') }>
            { actions.map((action, index) => <Dropdown.Item key={ action.id ?? index } id={ action.id ?? String(index) }
              textValue={ action.displayText } isDisabled={ disabled || action.isDisabled } onPress={ action.onPress }>
              <Label>{ action.displayText }</Label>
            </Dropdown.Item>) }
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div> }
  </div>;
}
