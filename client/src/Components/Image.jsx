import PropTypes from "prop-types";
import { API_BASE_URL } from '../api';

export default function Image({src, className, ...rest}) {
  const imageSrc = src?.includes('uploads')
    ? `${API_BASE_URL}/${src}`
    : `${API_BASE_URL}/uploads/${src}`;

  return <img {...rest} src={imageSrc} className={className} />;
}

Image.propTypes = {
  src: PropTypes.string,
  className: PropTypes.string,
};