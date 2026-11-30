"""Check neutron-removal bookkeeping before steel importance preparation."""
import numpy as np


def scattering_balance(total, absorption, production, multiplicity, limit=1e-8):
    """Compare total removal with absorption plus non-multiplying scattering."""
    total, absorption, production, multiplicity = [
        np.asarray(value, dtype=float) for value in
        (total, absorption, production, multiplicity)]
    groups = total.size
    if total.ndim != 1 or groups == 0 or absorption.shape != total.shape:
        raise ValueError('Require nonempty total and absorption group vectors.')
    if production.shape != (groups, groups) or multiplicity.shape != production.shape:
        raise ValueError('Require incoming/outgoing group matrices.')
    if not np.isfinite(limit) or limit <= 0:
        raise ValueError('Require a positive finite balance limit.')
    for value in (total, absorption, production, multiplicity):
        if not np.all(np.isfinite(value)) or np.any(value < 0):
            raise ValueError('Require finite nonnegative isotropic cross sections.')
    if np.any((production > 0) & (multiplicity == 0)):
        raise ValueError('Positive neutron production requires positive multiplicity.')
    scattering = np.divide(production, multiplicity,
                           out=np.zeros_like(production), where=multiplicity > 0).sum(axis=1)
    residual = scattering + absorption - total
    relative = np.divide(np.abs(residual), total,
                         out=np.zeros_like(total), where=total > 0)
    relative[(total == 0) & (residual != 0)] = np.inf
    return dict(passed=bool(np.all(relative <= limit)), limit=limit,
                scatteringRemoval=scattering.tolist(), residual=residual.tolist(),
                relativeResidual=relative.tolist(),
                failedIncomingGroups=np.flatnonzero(relative > limit).tolist())


def library_balance(path):
    """Inspect the isotropic order-zero library used by this importance model."""
    import openmc
    library = openmc.MGXSLibrary.from_hdf5(path)
    entries = []
    for data in library.xsdatas:
        if (data.representation, data.scatter_format, data.order) != ('isotropic', 'legendre', 0):
            raise ValueError('This balance gate requires isotropic order-zero scattering.')
        for index, temperature in enumerate(data.temperatures):
            result = scattering_balance(data.total[index], data.absorption[index],
                                        data.scatter_matrix[index][:, :, 0],
                                        data.multiplicity_matrix[index])
            entries.append(dict(material=data.name, temperatureK=float(temperature), **result))
    if not entries:
        raise ValueError('Require at least one material dataset.')
    return dict(passed=all(entry['passed'] for entry in entries),
                groupEdgesEv=library.energy_groups.group_edges.tolist(),
                matrixOrder='Incoming group first; descending energy.', materials=entries)


def require_balanced_library(path):
    """Reject an incomplete library without changing its cross sections."""
    result = library_balance(path)
    failed = [f"{entry['material']} at {entry['temperatureK']:g} K: "
              f"{len(entry['failedIncomingGroups'])} groups" for entry in result['materials']
              if not entry['passed']]
    if failed:
        raise ValueError('Multigroup scattering balance failed: ' + '; '.join(failed))
    return result
