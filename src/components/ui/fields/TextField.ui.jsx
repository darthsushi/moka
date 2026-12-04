import { useTranslation } from 'react-i18next';
import { fieldError } from '@/i18n/errors';
import { useEffect, useState } from 'react';
import { useController } from 'react-hook-form';
import { Button, FieldError, Input, InputGroup, Label, TextField } from '@heroui/react';

import { isNotNil, noop } from '@/helpers/ramda.helpers';

import Icon from '../icons/Icon.ui';

function InputField({
  control,
  defaultValue,
  label,
  max,
  maxLength,
  min,
  minLength,
  name,
  placeholder,
  type = 'text',
  autoFocus = false,
  isRequired = false,
  isDisabled = false,
  isReadOnly = false,
  errors = {},
  onChange = noop,
  registerError = noop,
  validate = () => true,
}) {
  const [isVisible, setIsVisible] = useState(false);
  const { t } = useTranslation();
  const {
    field,
    fieldState: { invalid, error },
  } = useController({
    name,
    control,
    defaultValue,
    rules: {
      required: isRequired,
      disabled: isDisabled,
      max,
      min,
      maxLength,
      minLength,
      validate,
    },
  });

  const handleOnChange = (actualValue) => {
    field.onChange(actualValue);
    onChange(actualValue);
  };

  useEffect(
    () => { registerError(isNotNil(error) ? { ...error, field: error.ref?.name } : { field: name, ref: null }) },
    [error, name, registerError]
  );

  /* if (type === 'password') {
    return (
      <>
        <Label>
          { label }
        </Label>
        <InputGroup fullWidth>
          <InputGroup.Input placeholder="Enter password" type="password" />
          <InputGroup.Suffix>
            <InputGroup.Suffix className="pe-0">
              <Button
                isIconOnly
                aria-label={ isVisible ? "Hide password" : "Show password" }
                size="sm"
                variant="ghost"
                onPress={ () => setIsVisible(!isVisible) }
              >
                <Icon name={ isVisible ? "visibility" : "visibility-off" } />
              </Button>
            </InputGroup.Suffix>
          </InputGroup.Suffix>
        </InputGroup>
      </>
    );
  } */

  return (
    <TextField
      fullWidth
      onChange={ handleOnChange }
      onBlur={ field.onBlur }
      value={ field.value ?? '' }
      name={ field.name }
      inputRef={ field.ref }
      isInvalid={ invalid }
      placeholder={ placeholder || '' }
      isDisabled={ isDisabled }
      type={ type }
      isReadOnly={ isReadOnly }
      autoFocus={ autoFocus }
      maxLength={ maxLength }
      minLength={ minLength }
      max={ max }
      min={ min }
    >
      <Label>
        { label }
      </Label>
      { type === 'password' ?
        <InputGroup
          placeholder={ placeholder || '' }
          maxLength={ maxLength }
          minLength={ minLength }
          max={ max }
          min={ min }
          variant="secondary"
        >
          <InputGroup.Input type={ isVisible ? "text" : "password" } />
          <InputGroup.Suffix className="pe-0">
            <Button
              isIconOnly
              aria-label={isVisible ? "Hide password" : "Show password"}
              size="sm"
              variant="ghost"
              onPress={() => setIsVisible(!isVisible)}
            >
              <Icon name={ isVisible ? "visibility" : "visibility-off" } />
            </Button>
          </InputGroup.Suffix>
        </InputGroup>
      :
        <Input
          placeholder={ placeholder || '' }
          maxLength={ maxLength }
          minLength={ minLength }
          max={ max }
          min={ min }
          variant="secondary"
        />
      }
      { isNotNil(error) &&
        <FieldError>
          {
            fieldError(t, error, errors, { min, max, minLength, maxLength })
          }
        </FieldError>
      }
    </TextField>
  );
};

export default InputField;
